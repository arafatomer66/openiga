-- OpenIGA Postgres bootstrap
-- Runs only on first container start (empty data dir).

CREATE DATABASE openiga_history WITH OWNER openiga;

\connect openiga
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE SCHEMA IF NOT EXISTS metamodel AUTHORIZATION openiga;
CREATE SCHEMA IF NOT EXISTS core      AUTHORIZATION openiga;
CREATE SCHEMA IF NOT EXISTS auth      AUTHORIZATION openiga;
CREATE SCHEMA IF NOT EXISTS dbq       AUTHORIZATION openiga;

\connect openiga_history
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE SCHEMA IF NOT EXISTS history AUTHORIZATION openiga;
