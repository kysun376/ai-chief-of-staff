import asyncio
from pathlib import Path


def generate_audio_brief(text: str, output_path: str) -> str:
    """Generate an MP3 audio file from text using Microsoft's edge-tts (no API key required)."""
    import edge_tts

    Path(output_path).parent.mkdir(parents=True, exist_ok=True)
    text = text[:4000]

    async def _run():
        communicate = edge_tts.Communicate(text, voice="en-US-GuyNeural")
        await communicate.save(output_path)

    asyncio.run(_run())
    return output_path
