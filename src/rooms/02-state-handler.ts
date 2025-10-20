import { Room, Client } from "colyseus";
import { Schema, type, MapSchema } from "@colyseus/schema";

/** ----------------------------
 * Player Schema
 * ---------------------------- */
class Player extends Schema {
  @type("string") name: string = "";
  @type("number") x = 0;
  @type("number") y = 1;
  @type("number") z = 0;
  @type("number") inputX = 0;
  @type("number") inputZ = 0;
  @type("string") animations: string = "Idle";
  @type("number") rot: number = 0;
}

/** ----------------------------
 * Carrot Schema
 * ---------------------------- */
class Carrot extends Schema {
  @type("string") state: string = "none"; // none, fresh, chopped, pieces
}

/** ----------------------------
 * Kitchen State
 * ---------------------------- */
class KitchenState extends Schema {
  @type({ map: Player }) players = new MapSchema<Player>();
  @type(Carrot) carrot = new Carrot();

  createPlayer(sessionId: string) {
    const player = new Player();
    player.name = `Player_${sessionId.substring(0, 5)}`;
    player.x = Math.floor(Math.random() * 5);
    player.z = Math.floor(Math.random() * 5);
    this.players.set(sessionId, player);
  }

  removePlayer(sessionId: string) {
    this.players.delete(sessionId);
  }

  // Attack(1h)
  movePlayer(sessionId: string, movement: { x: number; z: number }) {
    const player = this.players.get(sessionId);
    if (!player) return;

    player.inputX = movement.x || 0;
    player.inputZ = movement.z || 0;

    if (
      player.animations !== "Climbing" &&
      player.animations !== "Attack(1h)"
    ) {
      if (movement.x === 0 && movement.z === 0) {
        player.animations = "Idle";
      } else {
        player.animations = "Run";
        player.rot = Math.atan2(movement.x, movement.z) * (180 / Math.PI);
      }
    }
  }

  interactCarrot() {
    const states = ["none", "fresh", "chopped", "pieces"];
    const currentIndex = states.indexOf(this.carrot.state);
    this.carrot.state = states[(currentIndex + 1) % states.length]; // cycle states
  }
}

/** ----------------------------
 * Kitchen Room
 * ---------------------------- */
export class KitchenRoom extends Room<KitchenState> {
  maxClients = 4;

  onCreate() {
    this.setState(new KitchenState());
    console.log("KitchenRoom created!");

    this.onMessage("move", (client, data) => {
      this.state.movePlayer(client.sessionId, data);
    });

    this.onMessage("setAnimation", (client, data: { name: string }) => {
      const player = this.state.players.get(client.sessionId);
      if (player) {
        player.animations = data.name;

        // CRITICAL FIX: Set a timeout to revert the action animation.
        // This ensures the player doesn't get stuck in a chopping/climbing pose.
        if (data.name !== "Idle" && data.name !== "Run") {
          const revertTimeout = 750; // Milliseconds to display the action animation

          this.clock.setTimeout(() => {
            // Only revert if the player is still in the state that was set by this message
            if (player.animations === data.name) {
              // Check for movement before reverting to Idle
              if (player.inputX !== 0 || player.inputZ !== 0) {
                player.animations = "Run";
              } else {
                player.animations = "Idle";
              }
            }
          }, revertTimeout);
        }
      }
    });

    this.onMessage("interactCarrot", () => {
      this.state.interactCarrot();
    });
  }

  onJoin(client: Client) {
    console.log(client.sessionId, "joined!");
    this.state.createPlayer(client.sessionId);
  }

  onLeave(client: Client) {
    console.log(client.sessionId, "left!");
    this.state.removePlayer(client.sessionId);
  }

  onDispose() {
    console.log("Dispose KitchenRoom");
  }
}
