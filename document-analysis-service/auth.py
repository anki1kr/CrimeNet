"""The one check every route uses: the shared key the server sends with each request."""
import hmac
import os
from typing import Optional

from fastapi import Header, HTTPException


async def verify_internal_key(x_internal_service_key: Optional[str] = Header(None)):
    expected = os.environ.get("INTERNAL_SERVICE_KEY")
    if not expected:
        # No built-in fallback: a guessable key would open the service to anyone on the network.
        raise HTTPException(status_code=503, detail="Not configured: INTERNAL_SERVICE_KEY is not set")
    if x_internal_service_key is None or not hmac.compare_digest(x_internal_service_key.encode(), expected.encode()):
        raise HTTPException(status_code=401, detail="Invalid internal service key")
    return x_internal_service_key
