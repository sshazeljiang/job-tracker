const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const { format } = require('fast-csv');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 3001;
const CSV_FILE = path.join(__dirname, 'jobs.csv');

app.use(cors());
app.use(express.json());

const HEADERS = ['id', 'company', 'date', 'status', 'notes'];
const VALID_STATUSES = ['applied', 'interview_scheduled', 'interview_completed', 'offer', 'rejected'];

// Ensure CSV file exists with headers
function ensureCSV() {
  if (!fs.existsSync(CSV_FILE)) {
    fs.writeFileSync(CSV_FILE, HEADERS.join(',') + '\n');
  }
}

// Read all jobs from CSV
function readJobs() {
  return new Promise((resolve, reject) => {
    const jobs = [];
    if (!fs.existsSync(CSV_FILE)) {
      return resolve([]);
    }
    fs.createReadStream(CSV_FILE)
      .pipe(csv())
      .on('data', (row) => jobs.push(row))
      .on('end', () => resolve(jobs))
      .on('error', reject);
  });
}

// Write all jobs to CSV
function writeJobs(jobs) {
  return new Promise((resolve, reject) => {
    const ws = fs.createWriteStream(CSV_FILE);
    const csvStream = format({ headers: HEADERS });
    csvStream.pipe(ws);
    csvStream.on('finish', resolve);
    csvStream.on('error', reject);
    jobs.forEach((job) => csvStream.write(job));
    csvStream.end();
  });
}

// GET all jobs
app.get('/api/jobs', async (req, res) => {
  try {
    ensureCSV();
    const jobs = await readJobs();
    // Filter by status if query param provided
    const { status } = req.query;
    if (status && status !== 'all') {
      return res.json(jobs.filter((j) => j.status === status));
    }
    res.json(jobs);
  } catch (err) {
    res.status(500).json({ error: 'Failed to read jobs' });
  }
});

// POST new job
app.post('/api/jobs', async (req, res) => {
  try {
    const { company, date, status, notes } = req.body;
    if (!company || !date || !status) {
      return res.status(400).json({ error: 'company, date, and status are required' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const jobs = await readJobs();
    const newJob = { id: uuidv4(), company, date, status, notes: notes || '' };
    jobs.push(newJob);
    await writeJobs(jobs);
    res.status(201).json(newJob);
  } catch (err) {
    res.status(500).json({ error: 'Failed to add job' });
  }
});

// PUT update job
app.put('/api/jobs/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { company, date, status, notes } = req.body;
    if (status && !VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const jobs = await readJobs();
    const idx = jobs.findIndex((j) => j.id === id);
    if (idx === -1) return res.status(404).json({ error: 'Job not found' });
    jobs[idx] = { ...jobs[idx], ...{ company, date, status, notes } };
    await writeJobs(jobs);
    res.json(jobs[idx]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update job' });
  }
});

// DELETE job
app.delete('/api/jobs/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const jobs = await readJobs();
    const filtered = jobs.filter((j) => j.id !== id);
    if (filtered.length === jobs.length) return res.status(404).json({ error: 'Job not found' });
    await writeJobs(filtered);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete job' });
  }
});

app.listen(PORT, () => {
  console.log(`Job Tracker API running at http://localhost:${PORT}`);
  ensureCSV();
});
