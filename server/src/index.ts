import express from "express";

const app = express();
const PORT = 5000;

app.use(express.json());

app.get("/api/test", (req, res) => {
    res.json({
        message: "Server radi!"
    });
});

app.listen(PORT, () => {
    console.log(`Server radi na http://localhost:${PORT}`);
});