// backend/models/Worker.js
import mongoose from 'mongoose';

// Helper function to calculate working days in a specific month/year
function getWorkingDaysInMonth(month, year) {
  const daysInMonth = new Date(year, month, 0).getDate();
  let workingDays = 0;
  
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month - 1, day);
    const dayOfWeek = date.getDay();
    // Exclude Sundays (0)
    if (dayOfWeek !== 0) {
      workingDays++;
    }
  }
  
  return workingDays;
}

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
    monthlySalary: {
      type: Number,
      default: 0,
      min: [0, 'Monthly salary cannot be negative'],
    },
    hourlyRate: {
      type: Number,
      default: 0,
    },
  },
  { 
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

// Calculate hourly rate based on specific month's working days
workerSchema.methods.calculateHourlyRate = function(month, year) {
  if (this.monthlySalary && this.baseHoursPerDay && this.monthlySalary > 0) {
    const workingDays = getWorkingDaysInMonth(month, year);
    const hoursPerMonth = this.baseHoursPerDay * workingDays;
    return this.monthlySalary / hoursPerMonth;
  }
  return 0;
};

// Pre-save hook to calculate default hourly rate (using current month)
workerSchema.pre('save', function(next) {
  if (this.monthlySalary && this.monthlySalary > 0 && this.baseHoursPerDay) {
    if (this.isModified('monthlySalary') || this.isModified('baseHoursPerDay') || this.isNew) {
      const now = new Date();
      const currentMonth = now.getMonth() + 1;
      const currentYear = now.getFullYear();
      this.hourlyRate = this.calculateHourlyRate(currentMonth, currentYear);
    }
  } else {
    this.hourlyRate = 0;
  }
  next();
});

// Index for faster queries
workerSchema.index({ employeeId: 1 });
workerSchema.index({ department: 1 });
workerSchema.index({ name: 1 });

export default mongoose.model('Worker', workerSchema);
