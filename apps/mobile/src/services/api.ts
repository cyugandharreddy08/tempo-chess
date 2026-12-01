import type {
  BoardState,
  ChessComProfile,
  MoveOutcome,
  OtaChannel,
  OtaManifestResponse,
  OtaPlatform,
  ParsedGame,
} from '../types/chess';

const DEFAULT_API_BASE = 'http://localhost:8080';

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: string;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${DEFAULT_API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  const payload = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok || !payload.success || payload.data === undefined) {
    throw new Error(payload.error ?? `Request failed (${response.status})`);
  }
  return payload.data;
}

export const chessApi = {
  inspectPosition(fen?: string): Promise<BoardState> {
    return requestJson<BoardState>('/api/v1/chess/inspect', {
      method: 'POST',
      body: JSON.stringify({ fen: fen ?? null }),
    });
  },

  applyMove(fen: string | undefined, move: string): Promise<MoveOutcome> {
    return requestJson<MoveOutcome>('/api/v1/chess/move', {
      method: 'POST',
      body: JSON.stringify({ fen: fen ?? null, move }),
    });
  },

  parsePgn(pgn: string): Promise<ParsedGame> {
    return requestJson<ParsedGame>('/api/v1/chess/pgn/parse', {
      method: 'POST',
      body: JSON.stringify({ pgn }),
    });
  },

  getChessComProfile(username: string): Promise<ChessComProfile> {
    return requestJson<ChessComProfile>(
      `/api/v1/chesscom/profile/${encodeURIComponent(username.trim())}`
    );
  },

  checkOtaManifest(params: {
    platform: OtaPlatform;
    channel: OtaChannel;
    runtimeVersion: string;
    currentBundleVersion: string;
    deviceId: string;
  }): Promise<OtaManifestResponse> {
    const query = new URLSearchParams({
      platform: params.platform,
      channel: params.channel,
      runtime_version: params.runtimeVersion,
      current_bundle_version: params.currentBundleVersion,
      device_id: params.deviceId,
    });
    return requestJson<OtaManifestResponse>(`/api/v1/ota/manifest?${query.toString()}`);
  },

  sendOtaTelemetry(body: {
    release_id: string;
    device_id: string;
    event: 'downloaded' | 'applied' | 'rollback' | 'failed';
    error_message?: string;
  }): Promise<void> {
    return requestJson<unknown>('/api/v1/ota/telemetry', {
      method: 'POST',
      body: JSON.stringify(body),
    }).then(() => undefined);
  },
};
