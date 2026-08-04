// server/index.ts

import { bootstrap } from "./application/bootstrap";

import "./events/register";
import "./websocket/server";

void bootstrap();
