const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");

dotenv.config(); // Load .env variables

const app = express();
app.use(cors());
app.use(express.json());

// Load env values
const PORT = process.env.PORT || 4000;
const MAX_BEDS = process.env.MAX_BEDS ? Number(process.env.MAX_BEDS) : 74;

let patients = [];

/* Add patient */
app.post("/patients", (req, res) => {
  const { name } = req.body;

  if (!name?.trim()) {
    return res.status(400).json({ message: "Name is required" });
  }

  const activePatients = patients.filter(p => !p.discharged).length;

  if (activePatients >= MAX_BEDS) {
    return res.status(400).json({ message: "No beds available" });
  }

  const patient = {
    id: Date.now(),
    name,
    temperatures: [],
    visitedDates: [],
    discharged: false
  };

  patients.push(patient);
  res.json(patient);
});

/* Get all active patients */
app.get("/patients", (req, res) => {
  res.json(patients.filter(p => !p.discharged));
});

/* Record temperature (once per day) */
app.post("/patients/:id/temp", (req, res) => {
  const patient = patients.find(p => p.id == req.params.id);
  if (!patient) return res.status(404).json({ message: "Patient not found" });

  const { value } = req.body;
  const today = new Date().toDateString();

  const already = patient.temperatures.some(t => t.date === today);
  if (already) return res.status(400).json({ message: "Temperature already recorded today" });

  patient.temperatures.push({ value: Number(value), date: today });
  res.json({ message: "Temperature added" });
});

/* Doctor visit (once per day) */
app.post("/patients/:id/visit", (req, res) => {
  const patient = patients.find(p => p.id == req.params.id);
  if (!patient) return res.status(404).json({ message: "Patient not found" });

  const today = new Date().toDateString();

  if (patient.visitedDates.includes(today)) {
    return res.status(400).json({ message: "Doctor already visited today" });
  }

  patient.visitedDates.push(today);
  res.json({ message: "Doctor visit recorded" });
});

/* Check discharge eligibility */
app.get("/patients/:id/eligible", (req, res) => {
  const patient = patients.find(p => p.id == req.params.id);
  if (!patient) return res.status(404).json({ message: "Patient not found" });

  const last3 = patient.temperatures.slice(-3);
  const eligible = last3.length === 3 && last3.every(t => t.value < 99);

  res.json({ eligible });
});

/* Discharge patient */
app.post("/patients/:id/discharge", (req, res) => {
  const patient = patients.find(p => p.id == req.params.id);
  if (!patient) return res.status(404).json({ message: "Patient not found" });

  patient.discharged = true;
  res.json({ message: "Patient discharged" });
});

/* Stats */
app.get("/stats", (req, res) => {
  const total = patients.length;
  const discharged = patients.filter(p => p.discharged).length;
  const mortalityRate = total === 0 ? 0 : ((total - discharged) / total) * 100;

  res.json({
    totalPatients: total,
    discharged,
    mortalityRate: mortalityRate.toFixed(2) + "%"
  });
});

app.listen(PORT, () => {
  console.log("Backend running on port", PORT);
});
