-- Chess Platform Initial Schema (Supabase PostgreSQL)
-- Covers: Profiles, Chess.com Connections, Games, Analysis, Personal Chess Intelligence,
-- Puzzles, Openings, and Attendo-style Self-Hosted OTA Updates.

create extension if not exists "pgcrypto";

-- 1. User profiles
create table if not exists public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    username text unique,
    display_name text,
    skill_tier text not null default 'beginner' check (skill_tier in ('beginner', 'intermediate', 'advanced', 'competitive')),
    board_theme text not null default 'walnut',
    piece_set text not null default 'neo',
    sound_enabled boolean not null default true,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- 2. External chess provider connections (Chess.com, Lichess)
create table if not exists public.chess_connections (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    provider text not null check (provider in ('chesscom', 'lichess')),
    external_username text not null,
    is_public_import boolean not null default true,
    last_synced_at timestamptz,
    created_at timestamptz not null default now(),
    unique (user_id, provider, external_username)
);

-- 3. Games (imported or played)
create table if not exists public.games (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    source text not null check (source in ('chesscom', 'pgn_import', 'ai', 'local', 'online')),
    external_game_uuid text,
    external_url text,
    pgn text not null,
    white_player text not null,
    black_player text not null,
    white_rating integer,
    black_rating integer,
    result text not null,
    time_class text,
    time_control text,
    eco_code text,
    opening_name text,
    played_at timestamptz,
    analysis_status text not null default 'pending' check (analysis_status in ('pending', 'queued', 'running', 'completed', 'failed')),
    created_at timestamptz not null default now(),
    unique (user_id, source, external_game_uuid)
);

create index if not exists idx_games_user_played_at on public.games(user_id, played_at desc);
create index if not exists idx_games_eco on public.games(user_id, eco_code);

-- 4. Individual moves & FEN snapshots
create table if not exists public.game_moves (
    id uuid primary key default gen_random_uuid(),
    game_id uuid not null references public.games(id) on delete cascade,
    ply integer not null,
    move_number integer not null,
    turn text not null check (turn in ('white', 'black')),
    san text not null,
    uci text not null,
    fen_before text not null,
    fen_after text not null,
    eval_cp_before integer,
    eval_cp_after integer,
    best_move_uci text,
    classification text check (classification in ('brilliant', 'best', 'good', 'inaccuracy', 'mistake', 'blunder')),
    unique (game_id, ply)
);

-- 5. Classified mistakes (feeds Personal Chess Intelligence & Mistake-to-Puzzle)
create table if not exists public.mistakes (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    game_id uuid not null references public.games(id) on delete cascade,
    ply integer not null,
    fen text not null,
    played_uci text not null,
    best_uci text not null,
    theme text not null, -- e.g., 'knight_fork', 'pin', 'king_safety', 'endgame_opposition'
    severity text not null check (severity in ('inaccuracy', 'mistake', 'blunder')),
    confidence numeric(4, 3) not null default 0.900,
    created_at timestamptz not null default now()
);

create index if not exists idx_mistakes_user_theme on public.mistakes(user_id, theme);

-- 6. Personal Chess Intelligence skill profile
create table if not exists public.player_skill_profiles (
    user_id uuid primary key references public.profiles(id) on delete cascade,
    games_analyzed integer not null default 0,
    tactical_awareness integer not null default 50 check (tactical_awareness between 0 and 100),
    opening_knowledge integer not null default 50 check (opening_knowledge between 0 and 100),
    endgame_skill integer not null default 50 check (endgame_skill between 0 and 100),
    king_safety integer not null default 50 check (king_safety between 0 and 100),
    calculation integer not null default 50 check (calculation between 0 and 100),
    suggested_priority text,
    updated_at timestamptz not null default now()
);

-- 7. Puzzles (curated + Mistake-to-Puzzle)
create table if not exists public.puzzles (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references public.profiles(id) on delete cascade, -- null for global curated puzzles
    source_mistake_id uuid references public.mistakes(id) on delete set null,
    fen text not null,
    solution_uci text[] not null,
    themes text[] not null default '{}',
    rating integer not null default 1200,
    is_validated boolean not null default true,
    created_at timestamptz not null default now()
);

create table if not exists public.puzzle_attempts (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.profiles(id) on delete cascade,
    puzzle_id uuid not null references public.puzzles(id) on delete cascade,
    solved boolean not null,
    time_spent_ms integer,
    created_at timestamptz not null default now()
);

-- 8. Attendo-style Self-Hosted OTA Updates
create table if not exists public.ota_releases (
    id uuid primary key default gen_random_uuid(),
    channel text not null check (channel in ('production', 'staging', 'beta')),
    platform text not null check (platform in ('ios', 'android')),
    runtime_version text not null,
    bundle_version text not null,
    bundle_url text not null,
    sha256_hex text not null,
    size_bytes bigint not null,
    rollout_percentage smallint not null default 100 check (rollout_percentage between 0 and 100),
    is_mandatory boolean not null default false,
    is_rollback boolean not null default false,
    is_active boolean not null default true,
    release_notes text not null default '',
    applied_count bigint not null default 0,
    rollback_count bigint not null default 0,
    created_at timestamptz not null default now()
);

create index if not exists idx_ota_releases_lookup
    on public.ota_releases(platform, channel, runtime_version, is_active, created_at desc);

create table if not exists public.ota_rollout_events (
    id uuid primary key default gen_random_uuid(),
    release_id uuid not null references public.ota_releases(id) on delete cascade,
    device_id text not null,
    event_type text not null check (event_type in ('downloaded', 'applied', 'rollback', 'failed')),
    error_message text,
    created_at timestamptz not null default now()
);

-- Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.chess_connections enable row level security;
alter table public.games enable row level security;
alter table public.mistakes enable row level security;
alter table public.player_skill_profiles enable row level security;
alter table public.puzzle_attempts enable row level security;

create policy "Users manage own profile" on public.profiles
    for all using (auth.uid() = id);

create policy "Users manage own chess connections" on public.chess_connections
    for all using (auth.uid() = user_id);

create policy "Users manage own games" on public.games
    for all using (auth.uid() = user_id);

create policy "Users view own mistakes" on public.mistakes
    for all using (auth.uid() = user_id);

create policy "Users view own skill profile" on public.player_skill_profiles
    for all using (auth.uid() = user_id);

create policy "Users manage own puzzle attempts" on public.puzzle_attempts
    for all using (auth.uid() = user_id);
