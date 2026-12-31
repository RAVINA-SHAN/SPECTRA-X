import asyncio
import logging

from fastapi import WebSocket

log = logging.getLogger("spectra_x")


class Hub:
    def __init__(self) -> None:
        self.clients: set[WebSocket] = set()

    async def connect(self, ws: WebSocket) -> None:
        await ws.accept()
        self.clients.add(ws)
        log.info("dashboard connected (%d)", len(self.clients))

    def disconnect(self, ws: WebSocket) -> None:
        self.clients.discard(ws)
        log.info("dashboard disconnected (%d)", len(self.clients))

    async def broadcast(self, message: dict) -> None:
        async def send(ws: WebSocket) -> None:
            try:
                await asyncio.wait_for(ws.send_json(message), timeout=2)
            except Exception:
                self.disconnect(ws)

        await asyncio.gather(*(send(ws) for ws in list(self.clients)))


hub = Hub()
