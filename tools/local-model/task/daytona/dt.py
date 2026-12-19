"""Daytona runner for the Life OS task-model runs (all GPU work happens here, never locally).

Reuses the owner's proven setup: the API key comes from Windows Credential Manager
(target "Daytona-Codex") at run time and is never printed or written; long jobs run
detached with nohup and an exit marker; downloads are checked with sha256; every
sandbox is recorded in a ledger with its cost from Daytona's usage API.

    python dt.py capacity
    python dt.py create NAME --gpu H100 --image IMAGE [--cpu 8 --mem 64 --disk 200 --spot --hours 6]
    python dt.py put NAME LOCAL REMOTE        python dt.py get NAME REMOTE LOCAL
    python dt.py sh NAME "command"            (short commands only, 10 min limit)
    python dt.py job NAME JOB "command"       (detached; writes /work/jobs/JOB.log and JOB.exit)
    python dt.py wait NAME JOB [--every 30]   python dt.py tail NAME JOB
    python dt.py delete NAME                  python dt.py cost [--since 2026-12-19]
    python dt.py list
"""

from __future__ import annotations

import argparse
import ctypes
import ctypes.wintypes as wt
import hashlib
import json
import logging
import os
import re
import shlex
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

LEDGER = Path.home() / ".lifeos" / "task-models" / "ledger"
# On-demand list prices seen in December 2026 (USD per hour; CPU per vCPU, memory per GiB).
RATES = {"H100": 4.29, "L40S": 1.99, "RTX_4090": 0.99, "RTX-4090": 0.99}
CPU_RATE = 0.0504
MEM_RATE = 0.0162
LABEL = {"project": "lifeos-task-model"}


class _Credential(ctypes.Structure):
    _fields_ = [
        ("Flags", wt.DWORD), ("Type", wt.DWORD), ("TargetName", wt.LPWSTR), ("Comment", wt.LPWSTR),
        ("LastWritten", wt.FILETIME), ("CredentialBlobSize", wt.DWORD), ("CredentialBlob", ctypes.c_void_p),
        ("Persist", wt.DWORD), ("AttributeCount", wt.DWORD), ("Attributes", ctypes.c_void_p),
        ("TargetAlias", wt.LPWSTR), ("UserName", wt.LPWSTR),
    ]


def _api_key() -> str:
    api = ctypes.WinDLL("Advapi32.dll", use_last_error=True)
    ptr = ctypes.POINTER(_Credential)()
    api.CredReadW.argtypes = [wt.LPCWSTR, wt.DWORD, wt.DWORD, ctypes.POINTER(ctypes.POINTER(_Credential))]
    api.CredReadW.restype = wt.BOOL
    api.CredFree.argtypes = [ctypes.c_void_p]
    if not api.CredReadW("Daytona-Codex", 1, 0, ctypes.byref(ptr)):
        sys.exit("Daytona credential not found in Windows Credential Manager (target Daytona-Codex)")
    try:
        raw = ctypes.string_at(ptr.contents.CredentialBlob, ptr.contents.CredentialBlobSize)
        key = raw.decode("utf-16-le").strip("\x00").strip()
    finally:
        api.CredFree(ptr)
    if not key or not key.isascii() or not key.isprintable():
        sys.exit("Daytona credential has an unexpected format")
    return key


def safe(err: BaseException) -> str:
    """An error message with anything that looks like a token removed."""
    msg = str(err).splitlines()[0][:300] if str(err) else ""
    msg = re.sub(r"[A-Za-z0-9_/.=+-]{24,}", "[redacted]", msg)
    if any(k in msg.lower() for k in ("bearer", "api_key", "apikey", "password", "secret")):
        msg = "[message withheld]"
    return f"{type(err).__name__}: {msg}"


def _client():
    logging.disable(logging.CRITICAL)
    for k in tuple(os.environ):
        if k.startswith("DAYTONA_"):
            os.environ.pop(k)
    from daytona import Daytona, DaytonaConfig

    cloud = Daytona(DaytonaConfig(api_key=_api_key(), otel_enabled=False))
    return cloud, cloud.v0


def _record(name: str, **fields) -> dict:
    LEDGER.mkdir(parents=True, exist_ok=True)
    path = LEDGER / f"{name}.json"
    data = json.loads(path.read_text()) if path.exists() else {"name": name}
    data.update(fields)
    path.write_text(json.dumps(data, indent=2))
    return data


def _sandbox(client, name: str):
    box = client.get(name)
    if box.name != name:
        sys.exit("sandbox name mismatch")
    return box


def _org_id(cloud) -> str:
    """An API key is scoped to one organization and cannot list organizations; read it off a sandbox."""
    cache = LEDGER.parent / "org-id.txt"
    if cache.exists():
        return cache.read_text().strip()
    for box in cloud.v0.list():
        org = getattr(box, "organization_id", None)
        if org:
            cache.parent.mkdir(parents=True, exist_ok=True)
            cache.write_text(org)
            return org
    sys.exit("no sandbox to read the organization id from")


def cmd_capacity(cloud, client, _a) -> None:
    from daytona_api_client.api.organizations_api import OrganizationsApi

    cap = OrganizationsApi(client._api_client).get_gpu_capacity(_org_id(cloud)).capacity
    print(json.dumps(cap.to_dict() if hasattr(cap, "to_dict") else str(cap), indent=2, default=str))


def cmd_create(_cloud, client, a) -> None:
    from daytona.v0 import CreateSandboxFromImageParams, GpuType, Resources

    params = CreateSandboxFromImageParams(
        name=a.name, image=a.image,
        resources=Resources(cpu=a.cpu, memory=a.mem, disk=a.disk, gpu=a.gpus, gpu_type=getattr(GpuType, a.gpu)),
        public=False, auto_stop_interval=a.autostop, auto_delete_interval=0,
        ttl_minutes=int(a.hours * 60), spot=a.spot, labels=LABEL,
    )
    _record(a.name, gpu=f"{a.gpus}x{a.gpu}", spot=a.spot, image=a.image, cpu=a.cpu, mem=a.mem, disk=a.disk,
            ttlHours=a.hours, requested=time.time(), deleted=False)
    started = time.time()
    try:
        box = client.create(params, timeout=1200)
    except Exception as err:  # noqa: BLE001 - report and record, then exit non-zero
        _record(a.name, createError=safe(err))
        sys.exit(f"create failed: {safe(err)}")
    _record(a.name, created=time.time(), id=box.id, provisionSeconds=round(time.time() - started))
    print(json.dumps({"name": box.name, "id": box.id, "gpu": box.gpu, "gpuType": str(box.gpu_type),
                      "cpu": box.cpu, "memory": box.memory, "disk": box.disk}, default=str))


def _sh(box, command: str, timeout: int = 600) -> tuple[int, str]:
    res = box.process.exec(f"bash -lc {shlex.quote(command)}", timeout=timeout)
    return res.exit_code, res.result


def cmd_sh(_cloud, client, a) -> None:
    code, out = _sh(_sandbox(client, a.name), a.command, a.timeout)
    print(out)
    sys.exit(code)


def _sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def cmd_put(_cloud, client, a) -> None:
    box = _sandbox(client, a.name)
    local = Path(a.local)
    _sh(box, f"mkdir -p {shlex.quote(os.path.dirname(a.remote) or '/')}")
    box.fs.upload_file(local.read_bytes(), a.remote, 1800)
    code, out = _sh(box, f"sha256sum {shlex.quote(a.remote)}")
    remote_hash = out.split()[0] if code == 0 and out.strip() else ""
    if remote_hash != _sha256(local):
        sys.exit(f"upload checksum mismatch for {a.remote}")
    print(f"uploaded {local.name} -> {a.remote} ({local.stat().st_size} bytes, sha256 ok)")


def cmd_get(_cloud, client, a) -> None:
    box = _sandbox(client, a.name)
    local = Path(a.local)
    local.parent.mkdir(parents=True, exist_ok=True)
    code, out = _sh(box, f"sha256sum {shlex.quote(a.remote)}")
    if code != 0:
        sys.exit(f"no such remote file: {a.remote}")
    want = out.split()[0]
    partial = local.with_suffix(local.suffix + ".partial")
    box.fs.download_file(a.remote, str(partial), 7200)
    if _sha256(partial) != want:
        partial.unlink(missing_ok=True)
        sys.exit(f"download checksum mismatch for {a.remote}")
    partial.replace(local)
    print(f"downloaded {a.remote} -> {local} ({local.stat().st_size} bytes, sha256 ok)")


COPY_PORT = 8471
COPY_TIMEOUT_S = 3600  # per file; a 5 GB file takes about 4 minutes between sandboxes


def cmd_copy(_cloud, client, a) -> None:
    """Copy files from one sandbox to another over the source's private preview link.

    The source serves its directory read-only on COPY_PORT for the length of the copy; the target
    fetches with the preview token in a header. The token goes into a file on the target (mode
    600, removed afterwards) and is never printed. The fetch runs detached on the target and is
    polled with short calls: one exec call held open for a multi-GB download can hang after the
    download ends. Each file is checked against the source's sha256.
    """
    src, dst = _sandbox(client, a.src), _sandbox(client, a.dst)
    directory = os.path.dirname(a.paths[0])
    if any(os.path.dirname(p) != directory for p in a.paths):
        sys.exit("copy: all paths must be in one directory")
    header_file = "/tmp/copy-header"
    try:
        _sh(src, f"cd {shlex.quote(directory)} && setsid -f python3 -m http.server {COPY_PORT} --bind 0.0.0.0 "
                 f"> /tmp/copy-server.log 2>&1 < /dev/null; sleep 2; echo up", 60)
        link = src.get_preview_link(COPY_PORT)
        _sh(dst, f"mkdir -p {shlex.quote(a.to)} && umask 077 && printf '%s' "
                 f"{shlex.quote('X-Daytona-Preview-Token: ' + link.token)} > {header_file}")
        for path in a.paths:
            name = os.path.basename(path)
            code, out = _sh(src, f"sha256sum {shlex.quote(path)}")
            want = out.split()[0] if code == 0 and out.strip() else sys.exit(f"no such source file: {path}")
            target = f"{a.to.rstrip('/')}/{name}"
            done = f"/tmp/copy-{re.sub(r'[^A-Za-z0-9_.-]', '', name)}.exit"
            fetch = (f"curl -sSfL --retry 3 -H @{header_file} -o {shlex.quote(target)} "
                     f"{shlex.quote(link.url.rstrip('/') + '/' + name)}; echo $? > {done}")
            _sh(dst, f"rm -f {done}; setsid -f bash -c {shlex.quote(fetch)} > /dev/null 2>&1 < /dev/null; echo started", 60)
            deadline = time.time() + COPY_TIMEOUT_S
            while True:
                time.sleep(10)
                code, out = _sh(dst, f"cat {done} 2>/dev/null", 60)
                if out.strip():
                    break
                if time.time() > deadline:
                    sys.exit(f"copy of {name} did not finish in {COPY_TIMEOUT_S // 60} minutes")
            if out.strip() != "0":
                sys.exit(f"copy failed for {name} (curl exit {out.strip()})")
            code, out = _sh(dst, f"sha256sum {shlex.quote(target)}", 600)
            if code != 0 or not out.strip() or out.split()[0] != want:
                sys.exit(f"checksum mismatch for {name}")
            print(f"copied {a.src}:{path} -> {a.dst}:{target} (sha256 ok)", flush=True)
    finally:
        _sh(dst, f"rm -f {header_file}", 60)
        _sh(src, f"pkill -f '[h]ttp.server {COPY_PORT}' || true", 60)


def cmd_job(_cloud, client, a) -> None:
    box = _sandbox(client, a.name)
    job = re.sub(r"[^a-z0-9_-]", "", a.job.lower())
    # The sandbox's memory cap counts the page cache: after a few large models are read, the next
    # model load stalls in reclaim. A side loop drops cached pages of big files every two minutes
    # (drop_cache.py, uploaded by `put`; missing is harmless).
    cache_loop = (
        "(while true; do python3 /work/drop_cache.py /root/.cache/huggingface /work/out /work/data /work/adapters "
        ">/dev/null 2>&1; sleep 120; done) &\ncache_pid=$!\n"
    )
    script = (
        f"#!/bin/bash\nset -o pipefail\ncd /work\n{cache_loop}{a.command}\ncode=$?\nkill $cache_pid 2>/dev/null\n"
        f"echo $code > /work/jobs/{job}.exit.tmp\nmv /work/jobs/{job}.exit.tmp /work/jobs/{job}.exit\n"
    )
    _sh(box, f"mkdir -p /work/jobs && rm -f /work/jobs/{job}.exit")
    box.fs.upload_file(script.encode(), f"/work/jobs/{job}.sh", 120)
    # setsid -f puts the job in its own session so the toolbox exec returns at once instead of
    # waiting for the job's process tree to finish.
    code, out = _sh(box, f"cd /work && setsid -f bash /work/jobs/{job}.sh > /work/jobs/{job}.log 2>&1 < /dev/null; echo started", 60)
    if code != 0:
        sys.exit(out)
    _record(a.name, **{f"job_{job}_started": time.time()})
    print(f"job {job} started on {a.name}")


def _job_state(box, job: str) -> tuple[str | None, str]:
    _code, out = _sh(box, f"cat /work/jobs/{job}.exit 2>/dev/null; echo ---; tail -c 2500 /work/jobs/{job}.log 2>/dev/null")
    exit_part, _, log = out.partition("---")
    return (exit_part.strip() or None), log.strip()


def cmd_tail(_cloud, client, a) -> None:
    done, log = _job_state(_sandbox(client, a.name), a.job)
    print(log)
    print(f"[exit: {done}]" if done is not None else "[running]")


def cmd_wait(_cloud, client, a) -> None:
    box = _sandbox(client, a.name)
    deadline = time.time() + a.max_minutes * 60
    while time.time() < deadline:
        try:
            done, log = _job_state(box, a.job)
        except Exception as err:  # noqa: BLE001 - transient toolbox errors while polling
            print(f"poll issue: {safe(err)}", flush=True)
            time.sleep(a.every)
            continue
        if done is not None:
            print(log[-1500:])
            print(f"[exit: {done}]")
            sys.exit(0 if done == "0" else 1)
        time.sleep(a.every)
    print("[still running at the wait limit]")
    sys.exit(3)


def cmd_delete(_cloud, client, a) -> None:
    from daytona import DaytonaNotFoundError

    for attempt in range(3):
        try:
            client.get(a.name).delete(timeout=60, wait=True)
            break
        except DaytonaNotFoundError:
            break
        except Exception as err:  # noqa: BLE001
            print(f"delete retry {attempt + 1}: {safe(err)}")
            time.sleep(3)
    else:
        sys.exit(f"could not delete {a.name}: check the dashboard")
    _record(a.name, deleted=True, deletedAt=time.time())
    print(f"deleted {a.name}")


def cmd_list(_cloud, client, _a) -> None:
    for box in client.list():
        print(box.name, box.state, getattr(box, "gpu", ""), str(getattr(box, "gpu_type", "")), box.labels)


def cmd_cost(cloud, _client, a) -> None:
    from daytona_analytics_api_client import ApiClient, Configuration, UsageApi

    v0 = cloud.v0
    conn = ApiClient(Configuration(host=v0._get_analytics_api_url()))
    conn.default_headers["Authorization"] = v0._config_api.api_client.default_headers["Authorization"]
    end = datetime.now(timezone.utc).isoformat()
    rows = UsageApi(conn).organization_organization_id_usage_sandbox_get(
        _org_id(cloud), f"{a.since}T00:00:00Z", end, _request_timeout=30.0) or []
    ledgers = [json.loads(p.read_text()) for p in LEDGER.glob("*.json")] if LEDGER.exists() else []
    billed = {row.sandbox_id: float(row.total_price or 0) for row in rows}
    total = 0.0
    # Usage records appear once a sandbox stops; until then, estimate from uptime and list prices.
    for led in ledgers:
        if led.get("id") in billed:
            price, how = billed[led["id"]], "billed"
        elif led.get("created"):
            stop = led.get("deletedAt") or time.time()
            hours = (stop - led["created"]) / 3600
            gpu_rate = RATES.get(led.get("gpu", "").split("x")[-1], 0.0) * int(led.get("gpu", "1x").split("x")[0] or 1)
            rate = gpu_rate + led.get("cpu", 0) * CPU_RATE + led.get("mem", 0) * MEM_RATE
            price, how = hours * rate, f"estimate {hours:.2f} h at ${rate:.2f}/h"
        else:
            continue
        total += price
        _record(led["name"], cost=round(price, 2), costAt=end, costHow=how)
        print(f"{led['name']:40s} ${price:8.2f}  {how}")
    print(f"{'total (this project)':40s} ${total:8.2f}")


def main() -> None:
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("capacity")
    sub.add_parser("list")
    c = sub.add_parser("create")
    c.add_argument("name")
    c.add_argument("--gpu", default="H100")
    c.add_argument("--gpus", type=int, default=1)
    c.add_argument("--image", default="pytorch/pytorch:2.11.0-cuda12.8-cudnn9-runtime")
    c.add_argument("--cpu", type=int, default=8)
    c.add_argument("--mem", type=int, default=64)
    c.add_argument("--disk", type=int, default=200)
    c.add_argument("--spot", action="store_true")
    c.add_argument("--hours", type=float, default=6.0, help="hard time to live")
    c.add_argument("--autostop", type=int, default=30, help="minutes idle before Daytona stops it")
    for name, extra in (("sh", ["command"]), ("tail", ["job"]), ("delete", []), ("put", ["local", "remote"]), ("get", ["remote", "local"])):
        s = sub.add_parser(name)
        s.add_argument("name")
        for e in extra:
            s.add_argument(e)
        if name == "sh":
            s.add_argument("--timeout", type=int, default=600)
    j = sub.add_parser("job")
    j.add_argument("name")
    j.add_argument("job")
    j.add_argument("command")
    w = sub.add_parser("wait")
    w.add_argument("name")
    w.add_argument("job")
    w.add_argument("--every", type=int, default=30)
    w.add_argument("--max-minutes", type=int, default=600)
    cp = sub.add_parser("copy")
    cp.add_argument("src")
    cp.add_argument("dst")
    cp.add_argument("to", help="target directory on dst")
    cp.add_argument("paths", nargs="+", help="absolute file paths on src, all in one directory")
    k = sub.add_parser("cost")
    k.add_argument("--since", default="2026-12-19")
    args = p.parse_args()
    cloud, client = _client()
    try:
        globals()[f"cmd_{args.cmd}"](cloud, client, args)
    finally:
        cloud.close()


if __name__ == "__main__":
    main()
