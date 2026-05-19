const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();

const app = express();
const port = 3000;

app.use(cors());
app.use(express.json());

const db = new sqlite3.Database('./timetracker.db', (err) => {
    if (err) {
        console.error('Помилка підключення до бази даних:', err.message);
    } else {
        console.log('Успішне підключення до SQLite.');
        
        // Створення таблиці сеансів роботи з додатковим полем userId
        db.run(`CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            userId INTEGER,
            name TEXT NOT NULL,
            startTime TEXT,
            endTime TEXT,
            duration TEXT
        )`);

        db.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            gender TEXT,
            birthDate TEXT,
            password TEXT NOT NULL
        )`);
    }
});

// --- ЕНДПОІНТИ КОРИСТУВАЧІВ ---

app.post('/api/register', (req, res) => {
    const { name, email, gender, birthDate, password } = req.body;
    const query = `INSERT INTO users (name, email, gender, birthDate, password) VALUES (?, ?, ?, ?, ?)`;
    
    db.run(query, [name, email, gender, birthDate, password], function(err) {
        if (err) {
            if (err.message.includes('UNIQUE constraint failed')) {
                return res.status(400).json({ error: 'Користувач з таким Email вже існує!' });
            }
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true, userId: this.lastID });
    });
});

app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    const query = 'SELECT id, name, email, gender, birthDate FROM users WHERE email = ? AND password = ?';
    
    db.get(query, [email, password], (err, row) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        if (!row) {
            return res.status(400).json({ error: 'Неправильна електронна пошта або пароль.' });
        }
        res.json({ success: true, user: row });
    });
});

app.post('/api/profile/update', (req, res) => {
    const { id, name, gender, birthDate } = req.body;
    const query = `UPDATE users SET name = ?, gender = ?, birthDate = ? WHERE id = ?`;
    
    db.run(query, [name, gender, birthDate, id], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true });
    });
});

// --- ЕНДПОІНТИ РОБОТИ З ТАЙМЕРОМ (ПЕРСОНАЛІЗОВАНІ) ---

// Завантаження історії конкретного користувача за його ідентифікатором
app.get('/api/tasks', (req, res) => {
    const userId = req.query.userId;
    db.all('SELECT * FROM tasks WHERE userId = ?', [userId], (err, rows) => {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json(rows);
    });
});

// Збереження нового запису про час для конкретного користувача
app.post('/api/tasks', (req, res) => {
    const { userId, name, startTime, endTime, duration } = req.body;
    const query = `INSERT INTO tasks (userId, name, startTime, endTime, duration) VALUES (?, ?, ?, ?, ?)`;
    
    db.run(query, [userId, name, startTime, endTime, duration], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true, taskId: this.lastID });
    });
});

// Видалення обраного сеансу роботи
app.delete('/api/tasks/:id', (req, res) => {
    const id = req.params.id;
    db.run('DELETE FROM tasks WHERE id = ?', [id], function(err) {
        if (err) {
            return res.status(500).json({ error: err.message });
        }
        res.json({ success: true });
    });
});

app.listen(port, () => {
    console.log(`Сервер запущено на http://localhost:${port}`);
});