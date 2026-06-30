import express from "express";
import cors from "cors";
import { createServer } from "node:http";
import { Server } from "socket.io";

const app = express();

app.use(cors());
app.use(express.json());

const server = createServer(app);

const io = new Server(server, {
    cors: {
        origin: "*"
    }
});

app.get("/", (_, res) => {
    res.send("API funcionando");
});

io.on("connection", socket => {
    console.log(`Cliente conectado ${socket.id}`);

    socket.on("disconnect", () => {
        console.log(`Cliente desconectado ${socket.id}`);
    });
});

server.listen(3001, () => {
    console.log("Servidor iniciado");
    console.log("http://localhost:3001");
});
