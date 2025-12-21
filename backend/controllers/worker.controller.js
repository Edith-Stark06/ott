// backend/controllers/worker.controller.js
import Worker from '../models/Worker.js';
import OvertimeSummary from '../models/OvertimeSummary.js';
import mongoose from 'mongoose';

const PAID_OT_LIMIT_MINUTES = 72 * 60; // 4320 minutes

/**
 * Create a new worker
 * POST /api/workers
 */
export const createWorker = async (req, res) => {
  try {
    const { name, employeeId, department, role, baseHoursPerDay, hourlyRate } = req.body;

    // Validation
    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Worker name is required' });
    }

    if (!hourlyRate || hourlyRate <= 0) {
      return res.status(400).json({ message: 'Valid hourly rate is required' });
    }

    // Prepare worker data
    const workerData = {
      name: name.trim(),
      department: department || 'Shipyard',
      role: role ? role.toLowerCase().trim() : 'worker',
      baseHoursPerDay: baseHoursPerDay || 8,
      hourlyRate: Number(hourlyRate),
    };

    // Add employeeId only if provided
    if (employeeId && employeeId.trim()) {
      workerData.employeeId = employeeId.trim();
    }

    console.log('Creating worker with data:', workerData);

    const worker = await Worker.create(workerData);

    return res.status(201).json({ 
      message: 'Worker created successfully', 
      worker 
    });
  } catch (err) {
    console.error('Error creating worker:', err);

    // Handle duplicate employeeId error
    if (err.code === 11000) {
      return res.status(400).json({
        message: 'Employee ID already exists. Please use a different ID.',
      });
    }

    // Handle validation errors
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map(e => e.message);
      return res.status(400).json({
        message: messages.join(', '),
      });
    }

    return res.status(500).json({ 
      message: 'Error creating worker', 
      error: err.message 
    });
  }
};

/**
 * Get all workers
 * GET /api/workers
 */
export const getWorkers = async (req, res) => {
  try {
    const { month, year } = req.query;

    const workers = await Worker.find()
      .sort({ name: 1 })
      .lean();

    if (month && year) {
      const summaries = await OvertimeSummary.find({
        month: parseInt(month, 10),
        year: parseInt(year, 10),
      }).lean();

      const map = new Map(summaries.map((s) => [String(s.workerId), s]));

      const enriched = workers.map((w) => {
        const s = map.get(String(w._id));
        const totalPaid = s ? s.totalPaidMinutes : 0;
        const totalPayAmount = s ? s.totalOvertimePayAmount : 0;

        return {
          ...w,
          usedMinutes: totalPaid,
          usedHours: (totalPaid / 60).toFixed(2),
          remainingMinutes: Math.max(PAID_OT_LIMIT_MINUTES - totalPaid, 0),
          remainingHours: (Math.max(PAID_OT_LIMIT_MINUTES - totalPaid, 0) / 60).toFixed(2),
          totalOvertimePayAmount: totalPayAmount,
        };
      });

      return res.json({ workers: enriched });
    }

    return res.json({ workers });
  } catch (err) {
    console.error('Error fetching workers:', err);
    return res.status(500).json({ 
      message: 'Error fetching workers', 
      error: err.message 
    });
  }
};

/**
 * Get worker by ID
 * GET /api/workers/:id
 */
export const getWorkerById = async (req, res) => {
  try {
    const worker = await Worker.findById(req.params.id);
    if (!worker) {
      return res.status(404).json({ message: 'Worker not found' });
    }
    return res.json(worker);
  } catch (err) {
    console.error('Error fetching worker:', err);
    return res.status(500).json({ 
      message: 'Error fetching worker', 
      error: err.message 
    });
  }
};

/**
 * Update worker
 * PUT /api/workers/:id
 */
export const updateWorker = async (req, res) => {
  try {
    const { name, employeeId, department, role, baseHoursPerDay, hourlyRate } = req.body;

    const updateData = {};

    if (name) updateData.name = name.trim();
    if (employeeId !== undefined) updateData.employeeId = employeeId.trim() || null;
    if (department) updateData.department = department;
    if (role) updateData.role = role.toLowerCase().trim();
    if (baseHoursPerDay !== undefined) updateData.baseHoursPerDay = Number(baseHoursPerDay);
    if (hourlyRate !== undefined) updateData.hourlyRate = Number(hourlyRate);

    const worker = await Worker.findByIdAndUpdate(
      req.params.id, 
      updateData, 
      { new: true, runValidators: true }
    );

    if (!worker) {
      return res.status(404).json({ message: 'Worker not found' });
    }

    return res.json({ 
      message: 'Worker updated successfully',
      worker 
    });
  } catch (err) {
    console.error('Error updating worker:', err);

    if (err.code === 11000) {
      return res.status(400).json({
        message: 'Employee ID already exists. Please use a different ID.',
      });
    }

    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map(e => e.message);
      return res.status(400).json({
        message: messages.join(', '),
      });
    }

    return res.status(500).json({ 
      message: 'Error updating worker', 
      error: err.message 
    });
  }
};

/**
 * Delete worker
 * DELETE /api/workers/:id
 */
export const deleteWorker = async (req, res) => {
  try {
    const worker = await Worker.findByIdAndDelete(req.params.id);
    if (!worker) {
      return res.status(404).json({ message: 'Worker not found' });
    }
    return res.json({ 
      message: 'Worker deleted successfully',
      worker 
    });
  } catch (err) {
    console.error('Error deleting worker:', err);
    return res.status(500).json({ 
      message: 'Error deleting worker', 
      error: err.message 
    });
  }
};
