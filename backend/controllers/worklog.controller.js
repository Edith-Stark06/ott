// backend/controllers/worklog.controller.js
import mongoose from "mongoose";
import Worker from "../models/Worker.js";
import WorkLog from "../models/WorkLog.js";
import OvertimeSummary from "../models/OvertimeSummary.js";

const PAID_OT_LIMIT_MINUTES = 72 * 60; // 4320 minutes (72 hours max paid OT per month)
const DEFAULT_BASE_HOURS = 8; // Default base working hours per day
const WEEKDAY_MINIMUM_OT_MINUTES = 90; // 1.5 hours minimum for weekdays

/**
 * Helper function to calculate working days in a specific month/year (excluding Sundays)
 */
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

/**
 * ✅ FIXED: Parse date + time string into a Date object using LOCAL timezone
 */
function parseDateTime(dateDay, timeStr) {
  if (!timeStr) return null;

  // Extract YYYY-MM-DD from date string
  let dateStr;
  if (dateDay instanceof Date) {
    dateStr = dateDay.toISOString().slice(0, 10);
  } else {
    // Handle different date formats
    if (dateDay.includes('-')) {
      const parts = dateDay.split('-');
      if (parts[0].length === 2) {
        // It's DD-MM-YYYY, convert to YYYY-MM-DD
        dateStr = `${parts[2]}-${parts[1]}-${parts[0]}`;
      } else {
        // Already YYYY-MM-DD
        dateStr = dateDay;
      }
    } else {
      dateStr = dateDay;
    }
  }

  // If timeStr already has full datetime, return it
  if (timeStr.includes("T")) {
    return new Date(timeStr);
  }

  // Ensure timeStr is HH:mm:ss
  const full = timeStr.length === 5 ? timeStr + ":00" : timeStr;
  
  // ✅ CRITICAL FIX: Create date using local timezone components
  const [year, month, day] = dateStr.split('-').map(Number);
  const [hour, minute, second] = full.split(':').map(Number);
  
  // Use Date constructor with individual components (uses local timezone)
  return new Date(year, month - 1, day, hour, minute, second);
}

/**
 * Check if a date is a rest day (Sunday) or public holiday
 */
function getDayType(date, isPublicHoliday = false) {
  // ✅ CRITICAL: Check public holiday FIRST before day of week
  if (isPublicHoliday) return 'publicholiday';
  
  const dayOfWeek = date.getDay();
  if (dayOfWeek === 0) return 'restday'; // Sunday
  
  return 'weekday'; // Monday-Saturday
}

/**
 * CORRECTED OVERTIME CALCULATION LOGIC
 * 
 * WEEKDAYS:
 * - If actual OT <= 1.5h: Count as 1.5h (minimum base)
 * - If actual OT > 1.5h: Count actual OT hours
 * - Rate: 1.5x hourly rate
 * 
 * REST DAYS & PUBLIC HOLIDAYS:
 * - NO base hours deduction
 * - Count actual worked hours (minus lunch if selected)
 * - Multiply by 2 for equivalent OT hours
 * - Rate: Special formulas based on hours worked
 */
function calculateOvertimePay(worker, totalWorkedMinutes, dayType, month, year) {
  const baseHoursPerDay = worker.baseHoursPerDay || DEFAULT_BASE_HOURS;
  const baseMinutes = baseHoursPerDay * 60;
  
  // Calculate hourly rate based on working days in the specific month
  const workingDays = getWorkingDaysInMonth(month, year);
  const hoursPerMonth = baseHoursPerDay * workingDays;
  const hourlyRate = worker.monthlySalary / hoursPerMonth;
  const dailySalary = worker.monthlySalary / workingDays;

  let overtimeMinutes = 0;
  let baseMinutesDeducted = 0;
  let overtimeRate = 1.5;
  let overtimePayAmount = 0;
  let basePayAmount = 0;

  if (dayType === 'weekday') {
    // WEEKDAY LOGIC: Apply 1.5h minimum rule
    if (totalWorkedMinutes > baseMinutes) {
      const actualOT = totalWorkedMinutes - baseMinutes;
      baseMinutesDeducted = baseMinutes;
      
      // If actual OT <= 1.5 hours (90 minutes), count as 1.5 hours minimum
      if (actualOT <= WEEKDAY_MINIMUM_OT_MINUTES) {
        overtimeMinutes = WEEKDAY_MINIMUM_OT_MINUTES; // Minimum 1.5 hours
      } else {
        overtimeMinutes = actualOT; // Actual OT if more than 1.5h
      }
      
      // Calculate pay: 1.5x hourly rate
      overtimeRate = 1.5;
      overtimePayAmount = (overtimeMinutes / 60) * hourlyRate * overtimeRate;
    } else {
      overtimeMinutes = 0;
      baseMinutesDeducted = 0;
    }
    
  } else {
    // REST DAY & PUBLIC HOLIDAY LOGIC: No base deduction, multiply by 2
    baseMinutesDeducted = 0; // No base hours deduction
    overtimeMinutes = totalWorkedMinutes * 2; // Double the worked hours
    
    const actualWorkedHours = totalWorkedMinutes / 60;
    
    if (dayType === 'restday') {
      // Rest day rates
      if (actualWorkedHours <= 4) {
        // Half day or less: 1 day's salary
        basePayAmount = dailySalary;
        overtimePayAmount = dailySalary;
        overtimeRate = 0; // Special rate indicator
      } else if (actualWorkedHours <= baseHoursPerDay) {
        // Up to 1 full day: 2 days' salary
        basePayAmount = dailySalary * 2;
        overtimePayAmount = dailySalary * 2;
        overtimeRate = 0; // Special rate indicator
      } else {
        // Beyond 1 day: 2 days' salary + 1.5x for hours beyond base hours
        basePayAmount = dailySalary * 2;
        const extraHours = actualWorkedHours - baseHoursPerDay;
        overtimeRate = 1.5;
        const additionalPay = extraHours * hourlyRate * overtimeRate;
        overtimePayAmount = basePayAmount + additionalPay;
      }
    } else if (dayType === 'publicholiday') {
      // Public holidays: Extra day's salary + 1.5x for all hours worked
      basePayAmount = dailySalary; // Extra day's salary
      overtimeRate = 1.5;
      const overtimePay = actualWorkedHours * hourlyRate * overtimeRate;
      overtimePayAmount = basePayAmount + overtimePay;
    }
  }

  return {
    overtimeMinutes,
    baseMinutesDeducted,
    overtimeRate,
    overtimePayAmount: Math.round(overtimePayAmount * 100) / 100,
    basePayAmount: Math.round(basePayAmount * 100) / 100,
    hourlyRate: Math.round(hourlyRate * 100) / 100,
    workingDaysInMonth: workingDays,
  };
}

/**
 * Add a new work log entry
 * POST /api/worklogs
 */
export const addWorkLog = async (req, res) => {
  try {
    const {
      workerId,
      date,
      otStart,
      otEnd,
      deductLunch = true,
      notes = "",
      isPublicHoliday = false
    } = req.body;

    // 🔍 DEBUG: Log the incoming request
    console.log('\n🔍 === WORKLOG REQUEST DEBUG ===');
    console.log('📅 Date received:', date, '| Type:', typeof date);
    console.log('🎉 isPublicHoliday:', isPublicHoliday, '| Type:', typeof isPublicHoliday);
    console.log('⏰ Times:', otStart, '-', otEnd);

    // Validate required fields
    if (!workerId || !date || !otStart || !otEnd) {
      return res.status(400).json({
        message: "workerId, date, otStart and otEnd are required"
      });
    }

    // Find the worker
    const worker = await Worker.findById(workerId);
    if (!worker) {
      return res.status(404).json({ message: "Worker not found" });
    }

    // Check if worker has salary configured
    if (!worker.monthlySalary || worker.monthlySalary === 0) {
      return res.status(400).json({
        message: "Worker salary not configured. Please update worker's monthly salary first."
      });
    }

    // Parse start and end times
    const start = parseDateTime(date, otStart);
    let end = parseDateTime(date, otEnd);
    
    if (!start || !end) {
      return res.status(400).json({ message: "Invalid start or end time" });
    }

    // ✅ DEBUG: Check parsed date
    console.log('📊 Parsed start date:', start);
    console.log('📊 Start date string:', start.toString());
    console.log('🗓️  Day of week:', start.getDay(), '(0=Sunday, 1=Monday, ..., 6=Saturday)');

    // Handle overnight shifts
    if (end <= start) {
      end = new Date(end.getTime() + 24 * 60 * 60 * 1000);
    }

    // Calculate total worked minutes
    let totalWorkedMinutes = Math.round((end - start) / 60000);

    // Deduct lunch break if enabled
    if (deductLunch) {
      totalWorkedMinutes = Math.max(totalWorkedMinutes - 60, 0);
    }

    // Determine day type - PUBLIC HOLIDAY CHECK FIRST
    const dayType = getDayType(start, isPublicHoliday);

    console.log('🎯 Detected dayType:', dayType);
    console.log('⏱️  Total worked minutes:', totalWorkedMinutes);

    // Get month and year
    const month = start.getMonth() + 1;
    const year = start.getFullYear();

    // Calculate overtime with CORRECTED logic
    const otCalculation = calculateOvertimePay(
      worker,
      totalWorkedMinutes,
      dayType,
      month,
      year
    );

    console.log('💰 Overtime calculation:');
    console.log('   - Overtime minutes:', otCalculation.overtimeMinutes);
    console.log('   - Base minutes deducted:', otCalculation.baseMinutesDeducted);
    console.log('   - Pay amount:', otCalculation.overtimePayAmount);
    console.log('========================\n');

    // ✅ FIXED VALIDATION: Only check for weekdays, NOT for rest days/public holidays
    if (dayType === 'weekday' && otCalculation.overtimeMinutes <= 0) {
      const baseHoursPerDay = worker.baseHoursPerDay || DEFAULT_BASE_HOURS;
      const workedHours = Math.floor(totalWorkedMinutes / 60);
      const workedMins = totalWorkedMinutes % 60;
      
      console.log('❌ Weekday validation failed - no overtime');
      
      return res.status(400).json({
        message: `No overtime to record. Worker worked ${workedHours}h ${workedMins}m, which is within the ${baseHoursPerDay}h base hours.`,
        totalWorkedMinutes,
        baseHoursPerDay,
        overtimeMinutes: 0,
        debug: {
          dayType,
          dayOfWeek: start.getDay(),
          isPublicHoliday,
          parsedDate: start.toString()
        }
      });
    }

    // ✅ NEW VALIDATION: For rest days/public holidays, must have worked time
    if ((dayType === 'restday' || dayType === 'publicholiday') && totalWorkedMinutes <= 0) {
      console.log('❌ Rest/Public holiday validation failed - no worked time');
      
      return res.status(400).json({
        message: `No worked hours to record. Please check the time entries.`,
        totalWorkedMinutes: 0
      });
    }

    console.log('✅ VALIDATION PASSED - Proceeding to create worklog');

    const midnight = new Date(start.getFullYear(), start.getMonth(), start.getDate());

    // Get existing overtime summary
    const summary = await OvertimeSummary.findOne({ workerId, month, year });
    const alreadyPaidMinutes = summary ? summary.totalPaidMinutes : 0;
    const remainingPaidMinutes = Math.max(PAID_OT_LIMIT_MINUTES - alreadyPaidMinutes, 0);

    // Split into paid/unpaid based on 72h limit
    const paidMinutes = Math.min(otCalculation.overtimeMinutes, remainingPaidMinutes);
    const unpaidMinutes = otCalculation.overtimeMinutes - paidMinutes;

    // Calculate paid portion of OT pay
    const paidRatio = otCalculation.overtimeMinutes > 0
      ? paidMinutes / otCalculation.overtimeMinutes
      : 0;
    const paidAmount = otCalculation.overtimePayAmount * paidRatio;
    const unpaidAmount = otCalculation.overtimePayAmount * (1 - paidRatio);

    // Create the work log
    const newLog = await WorkLog.create({
      workerId,
      date: midnight,
      otStart,
      otEnd,
      dayType,
      totalWorkedMinutes,
      baseMinutesDeducted: otCalculation.baseMinutesDeducted,
      durationMinutes: otCalculation.overtimeMinutes,
      overtimeRate: otCalculation.overtimeRate,
      overtimePayAmount: paidAmount,
      paidMinutes,
      unpaidMinutes,
      month,
      year,
      notes: notes.trim(),
    });

    // Update summary
    await OvertimeSummary.findOneAndUpdate(
      { workerId, month, year },
      {
        $inc: {
          totalOvertimeMinutes: otCalculation.overtimeMinutes,
          totalPaidMinutes: paidMinutes,
          totalUnpaidMinutes: unpaidMinutes,
          totalOvertimePayAmount: paidAmount,
        },
        $setOnInsert: { workerId, month, year }
      },
      { upsert: true, new: true }
    );

    console.log('✅ Worklog created successfully:', newLog._id);

    return res.status(201).json({
      message: "Overtime recorded successfully",
      log: newLog,
      breakdown: {
        dayType,
        totalWorkedMinutes,
        lunchDeducted: deductLunch ? 60 : 0,
        baseHoursDeducted: otCalculation.baseMinutesDeducted / 60,
        overtimeRate: otCalculation.overtimeRate,
        basePayAmount: otCalculation.basePayAmount,
        hourlyRate: otCalculation.hourlyRate,
        workingDaysInMonth: otCalculation.workingDaysInMonth,
      },
      overtimeMinutes: otCalculation.overtimeMinutes,
      overtimePayAmount: otCalculation.overtimePayAmount,
      paidMinutes,
      paidAmount: Math.round(paidAmount * 100) / 100,
      unpaidMinutes,
      unpaidAmount: Math.round(unpaidAmount * 100) / 100,
      remainingPaidMinutesAfter: Math.max(remainingPaidMinutes - paidMinutes, 0),
    });

  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: "Duplicate worklog entry for this worker/date/time combination"
      });
    }

    console.error("❌ Error adding worklog:", err);
    return res.status(500).json({
      message: "Error adding worklog",
      error: err.message
    });
  }
};

/**
 * Get all work logs for a specific worker
 * GET /api/worklogs/:workerId
 */
export const getWorkLogsByWorker = async (req, res) => {
  try {
    const { workerId } = req.params;
    const { month, year } = req.query;

    if (!mongoose.Types.ObjectId.isValid(workerId)) {
      return res.status(400).json({ message: "Invalid worker ID" });
    }

    const query = { workerId };
    
    if (month && year) {
      query.month = parseInt(month, 10);
      query.year = parseInt(year, 10);
    } else if (month || year) {
      return res.status(400).json({
        message: "Both month and year are required for filtering"
      });
    }

    const logs = await WorkLog.find(query)
      .sort({ date: -1, createdAt: -1 })
      .lean();

    const totals = logs.reduce((acc, log) => {
      acc.totalOvertimeMinutes += log.durationMinutes || 0;
      acc.totalPaidMinutes += log.paidMinutes || 0;
      acc.totalUnpaidMinutes += log.unpaidMinutes || 0;
      acc.totalOvertimePayAmount += log.overtimePayAmount || 0;
      return acc;
    }, {
      totalOvertimeMinutes: 0,
      totalPaidMinutes: 0,
      totalUnpaidMinutes: 0,
      totalOvertimePayAmount: 0
    });

    return res.json({
      logs,
      count: logs.length,
      totals
    });

  } catch (err) {
    console.error("Error fetching work logs:", err);
    return res.status(500).json({
      message: "Error fetching logs",
      error: err.message
    });
  }
};

/**
 * Get all work logs (admin view)
 * GET /api/worklogs
 */
export const getAllWorkLogs = async (req, res) => {
  try {
    const { month, year, department } = req.query;

    const query = {};
    
    if (month && year) {
      query.month = parseInt(month, 10);
      query.year = parseInt(year, 10);
    }

    let logs = await WorkLog.find(query)
      .populate('workerId', 'name employeeId department role baseHoursPerDay monthlySalary')
      .sort({ date: -1, createdAt: -1 })
      .lean();

    if (department) {
      logs = logs.filter(log =>
        log.workerId && log.workerId.department === department
      );
    }

    return res.json({
      logs,
      count: logs.length
    });

  } catch (err) {
    console.error("Error fetching all work logs:", err);
    return res.status(500).json({
      message: "Error fetching logs",
      error: err.message
    });
  }
};

/**
 * Update an existing work log
 * PUT /api/worklogs/:logId
 */
export const updateWorkLog = async (req, res) => {
  try {
    const { logId } = req.params;
    const { otStart, otEnd, deductLunch, notes, isPublicHoliday } = req.body;

    const existingLog = await WorkLog.findById(logId);
    if (!existingLog) {
      return res.status(404).json({ message: "Log not found" });
    }

    const worker = await Worker.findById(existingLog.workerId);
    if (!worker) {
      return res.status(404).json({ message: "Worker not found" });
    }

    const newOtStart = otStart || existingLog.otStart;
    const newOtEnd = otEnd || existingLog.otEnd;
    const newDeductLunch = deductLunch !== undefined ? deductLunch : true;
    const newIsPublicHoliday = isPublicHoliday !== undefined ? isPublicHoliday : (existingLog.dayType === 'publicholiday');

    const dateStr = existingLog.date.toISOString().slice(0, 10);
    const start = parseDateTime(dateStr, newOtStart);
    let end = parseDateTime(dateStr, newOtEnd);

    if (!start || !end) {
      return res.status(400).json({ message: "Invalid start or end time" });
    }

    if (end <= start) {
      end = new Date(end.getTime() + 24 * 60 * 60 * 1000);
    }

    let totalWorkedMinutes = Math.round((end - start) / 60000);
    if (newDeductLunch) {
      totalWorkedMinutes = Math.max(totalWorkedMinutes - 60, 0);
    }

    const dayType = getDayType(start, newIsPublicHoliday);
    const month = existingLog.month;
    const year = existingLog.year;

    // Recalculate with CORRECTED logic
    const otCalculation = calculateOvertimePay(
      worker,
      totalWorkedMinutes,
      dayType,
      month,
      year
    );

    // ✅ FIXED VALIDATION for update as well
    if (dayType === 'weekday' && otCalculation.overtimeMinutes <= 0) {
      return res.status(400).json({
        message: `No overtime to record after update. Worked hours are within base hours.`
      });
    }

    if ((dayType === 'restday' || dayType === 'publicholiday') && totalWorkedMinutes <= 0) {
      return res.status(400).json({
        message: `No worked hours to record. Please check the time entries.`
      });
    }

    const oldOvertimeMinutes = existingLog.durationMinutes;
    const oldPaidMinutes = existingLog.paidMinutes;
    const oldUnpaidMinutes = existingLog.unpaidMinutes;
    const oldPayAmount = existingLog.overtimePayAmount;

    const summary = await OvertimeSummary.findOne({
      workerId: existingLog.workerId,
      month: existingLog.month,
      year: existingLog.year
    });

    const currentPaidWithoutThis = (summary?.totalPaidMinutes || 0) - oldPaidMinutes;
    const remainingPaid = Math.max(PAID_OT_LIMIT_MINUTES - currentPaidWithoutThis, 0);

    const newPaidMinutes = Math.min(otCalculation.overtimeMinutes, remainingPaid);
    const newUnpaidMinutes = otCalculation.overtimeMinutes - newPaidMinutes;

    const paidRatio = otCalculation.overtimeMinutes > 0
      ? newPaidMinutes / otCalculation.overtimeMinutes
      : 0;
    const newPaidAmount = otCalculation.overtimePayAmount * paidRatio;

    existingLog.otStart = newOtStart;
    existingLog.otEnd = newOtEnd;
    existingLog.dayType = dayType;
    existingLog.totalWorkedMinutes = totalWorkedMinutes;
    existingLog.baseMinutesDeducted = otCalculation.baseMinutesDeducted;
    existingLog.durationMinutes = otCalculation.overtimeMinutes;
    existingLog.overtimeRate = otCalculation.overtimeRate;
    existingLog.overtimePayAmount = newPaidAmount;
    existingLog.paidMinutes = newPaidMinutes;
    existingLog.unpaidMinutes = newUnpaidMinutes;
    if (notes !== undefined) existingLog.notes = notes.trim();

    await existingLog.save();

    await OvertimeSummary.findOneAndUpdate(
      { workerId: existingLog.workerId, month: existingLog.month, year: existingLog.year },
      {
        $inc: {
          totalOvertimeMinutes: otCalculation.overtimeMinutes - oldOvertimeMinutes,
          totalPaidMinutes: newPaidMinutes - oldPaidMinutes,
          totalUnpaidMinutes: newUnpaidMinutes - oldUnpaidMinutes,
          totalOvertimePayAmount: newPaidAmount - oldPayAmount,
        },
      }
    );

    return res.json({
      message: "Work log updated successfully",
      log: existingLog,
      paidMinutes: newPaidMinutes,
      unpaidMinutes: newUnpaidMinutes,
      paidAmount: Math.round(newPaidAmount * 100) / 100,
    });

  } catch (err) {
    console.error("Error updating worklog:", err);
    return res.status(500).json({
      message: "Error updating worklog",
      error: err.message
    });
  }
};

/**
 * Delete a work log entry
 * DELETE /api/worklogs/:logId
 */
export const deleteWorkLog = async (req, res) => {
  try {
    const { logId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(logId)) {
      return res.status(400).json({ message: "Invalid log ID" });
    }

    const log = await WorkLog.findById(logId);
    if (!log) {
      return res.status(404).json({ message: "Log not found" });
    }

    await OvertimeSummary.findOneAndUpdate(
      { workerId: log.workerId, month: log.month, year: log.year },
      {
        $inc: {
          totalOvertimeMinutes: -log.durationMinutes,
          totalPaidMinutes: -log.paidMinutes,
          totalUnpaidMinutes: -log.unpaidMinutes,
          totalOvertimePayAmount: -log.overtimePayAmount,
        },
      }
    );

    await WorkLog.findByIdAndDelete(logId);

    return res.json({
      message: "Log deleted successfully",
      deletedLog: {
        id: log._id,
        date: log.date,
        overtimeMinutes: log.durationMinutes,
        paidMinutes: log.paidMinutes,
        unpaidMinutes: log.unpaidMinutes,
        payAmount: log.overtimePayAmount,
      }
    });

  } catch (err) {
    console.error("Error deleting worklog:", err);
    return res.status(500).json({
      message: "Error deleting log",
      error: err.message
    });
  }
};

/**
 * Get overtime summary for a worker
 * GET /api/worklogs/summary/:workerId
 */
export const getWorkerOvertimeSummary = async (req, res) => {
  try {
    const { workerId } = req.params;
    const { month, year } = req.query;

    if (!mongoose.Types.ObjectId.isValid(workerId)) {
      return res.status(400).json({ message: "Invalid worker ID" });
    }

    const currentDate = new Date();
    const currentMonth = month ? parseInt(month) : currentDate.getMonth() + 1;
    const currentYear = year ? parseInt(year) : currentDate.getFullYear();

    const summary = await OvertimeSummary.findOne({
      workerId,
      month: currentMonth,
      year: currentYear,
    }).lean();

    const previousMonth = currentMonth === 1 ? 12 : currentMonth - 1;
    const previousYear = currentMonth === 1 ? currentYear - 1 : currentYear;

    const previousSummary = await OvertimeSummary.findOne({
      workerId,
      month: previousMonth,
      year: previousYear,
    }).lean();

    const remainingPaidMinutes = PAID_OT_LIMIT_MINUTES - (summary?.totalPaidMinutes || 0);

    return res.json({
      currentMonth: summary || {
        totalOvertimeMinutes: 0,
        totalPaidMinutes: 0,
        totalUnpaidMinutes: 0,
        totalOvertimePayAmount: 0,
        remainingPaidMinutes: PAID_OT_LIMIT_MINUTES,
      },
      previousMonth: previousSummary || {
        totalOvertimeMinutes: 0,
        totalPaidMinutes: 0,
        totalUnpaidMinutes: 0,
        totalOvertimePayAmount: 0,
        remainingPaidMinutes: PAID_OT_LIMIT_MINUTES,
      },
      remainingPaidMinutes: Math.max(remainingPaidMinutes, 0),
      remainingPaidHours: Math.max(remainingPaidMinutes / 60, 0).toFixed(2),
    });

  } catch (err) {
    console.error("Error fetching overtime summary:", err);
    return res.status(500).json({
      message: "Error fetching summary",
      error: err.message
    });
  }
};
