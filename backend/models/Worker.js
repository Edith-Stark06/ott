// backend/models/Worker.js
import mongoose from 'mongoose';

const workerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Worker name is required'],
      trim: true,
    },
    employeeId: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    department: {
      type: String,
      required: true,
      default: 'Shipyard',
      trim: true,
    },
    role: {
      type: String,
      enum: {
        values: ['worker', 'supervisor', 'manager', 'technician', 'engineer'],
        message: '{VALUE} is not a valid role. Valid roles are: worker, supervisor, manager, technician, engineer'
      },
      default: 'worker',
      required: true,
      lowercase: true,
      trim: true,
    },
    baseHoursPerDay: {
      type: Number,
      default: 8,
      min: [1, 'Base hours per day must be at least 1 hour'],
      max: [24, 'Base hours per day cannot exceed 24 hours'],
    },
  },
  { 
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Index for faster queries
workerSchema.index({ employeeId: 1 });
workerSchema.index({ department: 1 });
workerSchema.index({ name: 1 });

export default mongoose.model('Worker', workerSchema);
