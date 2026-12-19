"""Desktop speech boundary for Life OS.

The engine is deliberately selected only after check S9. This package contains
the transcription boundary, loopback endpoint, whisper.cpp candidate adapter and
the S9 measurement harness; nothing here performs network access.
"""

from .server import create_server
from .transcribe import SpeechNotConfigured, SpeechTimeout, SpeechUnreadable, transcribe_audio, transcribe_request

__all__ = [
    "SpeechNotConfigured",
    "SpeechTimeout",
    "SpeechUnreadable",
    "create_server",
    "transcribe_audio",
    "transcribe_request",
]
