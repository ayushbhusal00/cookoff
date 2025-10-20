// src/app.config.ts
import config from "@colyseus/tools";
import express from "express";
import serveIndex from "serve-index";
import path from "path";
import { KitchenRoom } from "./rooms/02-state-handler";

export default config({
  initializeGameServer: (gameServer) => {
    gameServer.define("kitchen_room", KitchenRoom).enableRealtimeListing();
  },

  initializeExpress: (app) => {
    app.use(
      "/",
      serveIndex(path.join(__dirname, "../static"), { icons: true })
    );
    app.use("/", express.static(path.join(__dirname, "../static")));
  },
});
