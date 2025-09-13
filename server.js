const express = require("express");
const cors = require("cors");
const pool = require("./db");
const app = express();
const bcrypt = require("bcrypt")
const bodyParser = require("body-parser")
const jwt = require("jsonwebtoken")

app.use(cors());
app.use(express.json());
app.use(bodyParser.json())

const SECRET_KEY = "rahasia123"

app.post("/register", async (req, res) => {
  const { username, password, email } = req.body;

  if (!username && !email) {
    res.status(400).json({error : "username dan email harus di isi"})
  }

  if(!username) {
    res.status(400).json({error : "username harus di isi"})
  }

  if (!password) {
    res.status(400).json({error : "password belum di isi"})
  }
  try {
    const existingUser = await pool.query(
      "SELECT * FROM users WHERE username = $1",
      [username]
    );
    
    if (existingUser.rows.length > 0) {
      return res.status(400).json({ message : "Username telah digunakan" })
    } 

    const hashedPassword = await bcrypt.hash(password, 10)
    
    const result = await pool.query(
      "INSERT INTO users (username, password, email) VALUES ($1, $2, $3) RETURNING *",
      [username, hashedPassword, email]
    );

    res.json({ message: "User berhasil diregistrasi", user: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Terjadi kesalahan" });
  }
});

app.post("/login", async (req, res) => {
  const { username, password} = req.body;

  try {
    const result = await pool.query(
      "SELECT * FROM users WHERE username = $1",
      [username]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: "Username salah" })
    } 

    const user = result.rows[0]
    const match = await bcrypt.compare(password, user.password)

    if (!match){
      return res.status(400).json({ error : "Password salah"})
    }

    const {password : pwd, ...userWithoutPassword} = user

    const token = jwt.sign({username : user.username}, SECRET_KEY, {expiresIn : '1h'})

    res.json({ message: "Login berhasil", user : userWithoutPassword, token })

  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Terjadi kesalahan" });
  }
});

app.post("/reset-password", async (req, res) => {
  const {username, newPassword} = req.body

  const hashedPassword = await bcrypt.hash(newPassword, 10)

  await pool.query (
    "UPDATE users SET password = $1 WHERE username = $2",
    [hashedPassword, username]
  )

  res.json({message : "pssword berhasil di ubah"})

})

app.get("/dashboard", (req, res) => {
  const authHeader = req.headers["authorization"]
  const token = authHeader && authHeader.split(" ")[1]

  if (!token) {
    return res.status(401).json({message : "Tidak ada token"})
  }

  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) {
      return res.status(403).json({message : "Token tidak sah"})
    }
    res.json({
      message : `Selamat datang ${user.username} di halaman utama kamu!!!`, 
      user : user,
      status : "sukses",
      time : new Date().toISOString()
    })
  }) 
})


app.listen(3000, () => {
  console.log("Server berjalan di http://localhost:3000");
});
