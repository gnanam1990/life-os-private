"""Ask the kernel to drop cached pages of big files (model weights, data) on a Daytona box.

Daytona sandboxes cap memory per cgroup and count the page cache against the cap; after a few
large models are read, a new model load can stall in reclaim. posix_fadvise(DONTNEED) needs no
privileges, unlike /proc/sys/vm/drop_caches.

    python drop_cache.py /root/.cache/huggingface /work
"""

import os
import sys

MIN_BYTES = 1 << 20


def drop(path: str) -> int:
    dropped = 0
    for root, _, files in os.walk(path):
        for name in files:
            full = os.path.join(root, name)
            try:
                if os.path.islink(full) or os.path.getsize(full) < MIN_BYTES:
                    continue
                fd = os.open(full, os.O_RDONLY)
                try:
                    os.posix_fadvise(fd, 0, 0, os.POSIX_FADV_DONTNEED)
                    dropped += os.path.getsize(full)
                finally:
                    os.close(fd)
            except OSError:
                continue
    return dropped


if __name__ == "__main__":
    total = sum(drop(p) for p in sys.argv[1:] or ["/root/.cache/huggingface", "/work"])
    print(f"asked to drop {total / 2**30:.1f} GiB of cached file pages")
