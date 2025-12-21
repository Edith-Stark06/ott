// pages/dashboard/enterOT.jsx
import { useState, useEffect } from 'react';
import { 
  Clock, 
  Calendar, 
  AlertCircle, 
  CheckCircle, 
  X, 
  Loader, 
  ArrowRight,
  Sun,
  Moon,
  CalendarCheck
} from 'lucide-react';
import API from '@/lib/api';

export default function EnterOT() {
  const [formData, setFormData] = useState({
    workerId: '',
    date: '',
    otStart: '',
    otEnd: '',
    otStartPeriod: 'AM',
    otEndPeriod: 'PM',
    deductLunch: true,
    isPublicHoliday: false,
    notes: '',
  });

  const [workers, setWorkers] = useState([]);
  const [selectedWorker, setSelectedWorker] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadingWorkers, setLoadingWorkers] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [calculation, setCalculation] = useState(null);

  useEffect(() => {
    fetchWorkers();
  }, []);

  const getCurrentDate = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const fetchWorkers = async () => {
    setLoadingWorkers(true);
    try {
      const response = await API.get('/workers');
      setWorkers(response.data.workers || []);
    } catch (err) {
      console.error('Error fetching workers:', err);
      setError('Failed to fetch workers');
    } finally {
      setLoadingWorkers(false);
    }
  };

  // Convert 12-hour format to 24-hour format
  const convertTo24Hour = (time12h, period) => {
    if (!time12h) return '';
    
    let [hours, minutes] = time12h.split(':').map(Number);
    
    if (period === 'PM' && hours !== 12) {
      hours += 12;
    } else if (period === 'AM' && hours === 12) {
      hours = 0;
    }
    
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  };

  useEffect(() => {
    if (selectedWorker && formData.otStart && formData.otEnd && formData.date) {
      calculatePreview();
    } else {
      setCalculation(null);
    }
  }, [formData.otStart, formData.otEnd, formData.otStartPeriod, formData.otEndPeriod, formData.deductLunch, formData.isPublicHoliday, formData.date, selectedWorker]);

  const calculatePreview = () => {
    if (!selectedWorker || !formData.otStart || !formData.otEnd) {
      setCalculation(null);
      return;
    }

    try {
      // Convert 12-hour to 24-hour format
      const start24 = convertTo24Hour(formData.otStart, formData.otStartPeriod);
      const end24 = convertTo24Hour(formData.otEnd, formData.otEndPeriod);

      const [startHour, startMin] = start24.split(':').map(Number);
      const [endHour, endMin] = end24.split(':').map(Number);

      let startMinutes = startHour * 60 + startMin;
      let endMinutes = endHour * 60 + endMin;

      if (endMinutes <= startMinutes) {
        endMinutes += 24 * 60;
      }

      let totalWorkedMinutes = endMinutes - startMinutes;

      let lunchDeducted = 0;
      if (formData.deductLunch) {
        lunchDeducted = 60;
        totalWorkedMinutes = Math.max(totalWorkedMinutes - 60, 0);
      }

      // Parse date correctly using local timezone
      const [year, month, day] = formData.date.split('-').map(Number);
      const dateObj = new Date(year, month - 1, day);
      const dayOfWeek = dateObj.getDay();
      let dayType = 'weekday';
      
      if (formData.isPublicHoliday) {
        dayType = 'publicholiday';
      } else if (dayOfWeek === 0) {
        dayType = 'restday';
      }

      const baseHoursPerDay = selectedWorker.baseHoursPerDay || 8;
      const baseMinutes = baseHoursPerDay * 60;

      let baseHoursDisplay = 0;
      let overtimeDisplay = 0;
      let overtimeEquivalent = 0;
      let actualOTMinutes = 0;
      let explanation = '';
      let hasOvertime = false;
      let showBaseHours = false;

      if (dayType === 'weekday') {
        showBaseHours = true;
        
        if (totalWorkedMinutes > baseMinutes) {
          actualOTMinutes = totalWorkedMinutes - baseMinutes;
          baseHoursDisplay = baseMinutes;
          hasOvertime = true;
          
          if (actualOTMinutes <= 90) {
            overtimeDisplay = 90;
            overtimeEquivalent = 90;
            explanation = `Actual OT: ${formatMinutes(actualOTMinutes)} → Rounded up to 1h 30m (weekday minimum)`;
          } else {
            overtimeDisplay = actualOTMinutes;
            overtimeEquivalent = actualOTMinutes;
            explanation = `Actual OT: ${formatMinutes(actualOTMinutes)}`;
          }
        } else {
          baseHoursDisplay = totalWorkedMinutes;
          overtimeDisplay = 0;
          overtimeEquivalent = 0;
          actualOTMinutes = 0;
          hasOvertime = false;
          explanation = `No overtime - worked ${formatMinutes(totalWorkedMinutes)} (within ${baseHoursPerDay}h base hours)`;
        }
      } else {
        showBaseHours = false;
        baseHoursDisplay = 0;
        overtimeDisplay = totalWorkedMinutes;
        overtimeEquivalent = totalWorkedMinutes * 2;
        actualOTMinutes = totalWorkedMinutes;
        hasOvertime = totalWorkedMinutes > 0;
        
        if (dayType === 'restday') {
          explanation = `Rest Day: ${formatMinutes(totalWorkedMinutes)} worked → ${formatMinutes(overtimeEquivalent)} OT equivalent (×2 multiplier)`;
        } else {
          explanation = `Public Holiday: ${formatMinutes(totalWorkedMinutes)} worked → ${formatMinutes(overtimeEquivalent)} OT equivalent (×2 multiplier)`;
        }
      }

      setCalculation({
        totalWorkedMinutes,
        lunchDeducted,
        baseMinutes: baseHoursDisplay,
        overtimeMinutes: overtimeDisplay,
        overtimeEquivalent: overtimeEquivalent,
        actualOTMinutes: actualOTMinutes,
        dayType,
        explanation,
        baseHoursPerDay,
        hasOvertime,
        showBaseHours,
      });
    } catch (err) {
      console.error('Calculation error:', err);
      setCalculation(null);
    }
  };

  const formatMinutes = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours === 0) return `${mins}m`;
    if (mins === 0) return `${hours}h`;
    return `${hours}h ${mins}m`;
  };

  const handleWorkerChange = (e) => {
    const workerId = e.target.value;
    setFormData((prev) => ({ ...prev, workerId }));
    
    const worker = workers.find((w) => w._id === workerId);
    setSelectedWorker(worker || null);
    setError('');
    setSuccess('');
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
    setError('');
    setSuccess('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.workerId) {
      setError('Please select a worker');
      return;
    }

    if (!formData.date) {
      setError('Please select a date');
      return;
    }

    if (!formData.otStart || !formData.otEnd) {
      setError('Please enter both start and end times');
      return;
    }

    const selectedDate = new Date(formData.date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    selectedDate.setHours(0, 0, 0, 0);

    if (selectedDate > today) {
      setError('Date cannot be in the future');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      // Convert 12-hour to 24-hour format for API
      const otStart24 = convertTo24Hour(formData.otStart, formData.otStartPeriod);
      const otEnd24 = convertTo24Hour(formData.otEnd, formData.otEndPeriod);

      const payload = {
        workerId: formData.workerId,
        date: formData.date,
        otStart: otStart24,
        otEnd: otEnd24,
        deductLunch: formData.deductLunch,
        isPublicHoliday: formData.isPublicHoliday,
        notes: formData.notes.trim(),
      };

      console.log('📤 Submitting payload:', payload);

      const response = await API.post('/worklogs', payload);

      setSuccess(`Overtime recorded successfully! ${formatMinutes(response.data.overtimeMinutes)} overtime logged.`);

      setFormData({
        workerId: formData.workerId,
        date: '',
        otStart: '',
        otEnd: '',
        otStartPeriod: 'AM',
        otEndPeriod: 'PM',
        deductLunch: true,
        isPublicHoliday: false,
        notes: '',
      });
      setCalculation(null);

      setTimeout(() => setSuccess(''), 5000);
    } catch (err) {
      console.error('❌ Error submitting OT:', err);
      console.error('Error response:', err.response?.data);
      setError(err.response?.data?.message || 'Failed to record overtime. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFormData({
      workerId: '',
      date: '',
      otStart: '',
      otEnd: '',
      otStartPeriod: 'AM',
      otEndPeriod: 'PM',
      deductLunch: true,
      isPublicHoliday: false,
      notes: '',
    });
    setSelectedWorker(null);
    setCalculation(null);
    setError('');
    setSuccess('');
  };

  const getDayTypeDisplay = () => {
    if (!formData.date) return null;

    const [year, month, day] = formData.date.split('-').map(Number);
    const dateObj = new Date(year, month - 1, day);
    const dayOfWeek = dateObj.getDay();
    
    if (formData.isPublicHoliday) {
      return {
        type: 'publicholiday',
        label: 'Public Holiday',
        description: 'All hours tracked as overtime (×2 equivalent)',
        icon: CalendarCheck,
        color: 'purple',
      };
    }
    
    if (dayOfWeek === 0) {
      return {
        type: 'restday',
        label: 'Rest Day (Sunday)',
        description: 'All hours tracked as overtime (×2 equivalent)',
        icon: Moon,
        color: 'amber',
      };
    }
    
    return {
      type: 'weekday',
      label: 'Weekday',
      description: 'Overtime calculated after base hours',
      icon: Sun,
      color: 'blue',
    };
  };

  const dayTypeInfo = getDayTypeDisplay();

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6 lg:mt-0 mt-10">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-xl shadow-sm p-4 md:p-6 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 md:w-12 md:h-12 bg-indigo-800 rounded-xl flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 md:w-6 md:h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-gray-900">Enter Overtime</h1>
              <p className="text-xs md:text-sm text-gray-500">Record overtime hours for workers</p>
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-red-800">Error</p>
              <p className="text-sm text-red-700">{error}</p>
            </div>
            <button onClick={() => setError('')} className="text-red-400 hover:text-red-600 shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Success Alert */}
        {success && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6 flex items-start gap-3">
            <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-green-800">Success</p>
              <p className="text-sm text-green-700">{success}</p>
            </div>
            <button onClick={() => setSuccess('')} className="text-green-400 hover:text-green-600 shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Main Form */}
        <div className="bg-white rounded-xl shadow-sm p-4 md:p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Worker Selection */}
            <div>
              <label htmlFor="workerId" className="block text-sm font-medium text-gray-700 mb-2">
                Select Worker <span className="text-red-500">*</span>
              </label>
              {loadingWorkers ? (
                <div className="flex items-center gap-2 text-gray-500 text-sm">
                  <Loader className="w-4 h-4 animate-spin" />
                  Loading workers...
                </div>
              ) : (
                <select
                  id="workerId"
                  name="workerId"
                  value={formData.workerId}
                  onChange={handleWorkerChange}
                  required
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition text-sm"
                >
                  <option value="">-- Select a worker --</option>
                  {workers.map((worker) => (
                    <option key={worker._id} value={worker._id}>
                      {worker.name} {worker.employeeId ? `(${worker.employeeId})` : ''} - {worker.department}
                    </option>
                  ))}
                </select>
              )}
              {selectedWorker && (
                <div className="mt-2 p-3 bg-gray-50 rounded-lg">
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="px-2 py-1 bg-blue-100 text-blue-700 rounded">
                      {selectedWorker.department}
                    </span>
                    <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded capitalize">
                      {selectedWorker.role}
                    </span>
                    <span className="px-2 py-1 bg-green-100 text-green-700 rounded">
                      Base: {selectedWorker.baseHoursPerDay}h/day
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Date */}
            <div>
              <label htmlFor="date" className="block text-sm font-medium text-gray-700 mb-2">
                Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                id="date"
                name="date"
                value={formData.date}
                onChange={handleChange}
                max={getCurrentDate()}
                required
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition text-sm"
              />
              <p className="text-xs text-gray-500 mt-1">
                Current date: {getCurrentDate()} (must not be in the future)
              </p>
            </div>

            {/* Day Type Display */}
            {dayTypeInfo && (
              <div className={`p-4 rounded-lg border-2 ${
                dayTypeInfo.color === 'amber' ? 'bg-amber-50 border-amber-200' :
                dayTypeInfo.color === 'purple' ? 'bg-purple-50 border-purple-200' :
                'bg-blue-50 border-blue-200'
              }`}>
                <div className="flex items-start gap-3">
                  <dayTypeInfo.icon className={`w-5 h-5 shrink-0 mt-0.5 ${
                    dayTypeInfo.color === 'amber' ? 'text-amber-600' :
                    dayTypeInfo.color === 'purple' ? 'text-purple-600' :
                    'text-blue-600'
                  }`} />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-3">
                      <p className={`font-medium ${
                        dayTypeInfo.color === 'amber' ? 'text-amber-900' :
                        dayTypeInfo.color === 'purple' ? 'text-purple-900' :
                        'text-blue-900'
                      }`}>
                        Day Type: {dayTypeInfo.label}
                      </p>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          name="isPublicHoliday"
                          checked={formData.isPublicHoliday}
                          onChange={handleChange}
                          className="w-4 h-4 text-indigo-600 rounded focus:ring-2 focus:ring-indigo-500"
                        />
                        <span className="text-sm text-gray-700">Public Holiday</span>
                      </label>
                    </div>
                    <p className={`text-sm mt-1 ${
                      dayTypeInfo.color === 'amber' ? 'text-amber-700' :
                      dayTypeInfo.color === 'purple' ? 'text-purple-700' :
                      'text-blue-700'
                    }`}>
                      {dayTypeInfo.description}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Time In & Time Out - 12 Hour Format */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Time In */}
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                  <ArrowRight className="w-4 h-4 text-green-600" />
                  Time In <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="time"
                    name="otStart"
                    value={formData.otStart}
                    onChange={handleChange}
                    required
                    className="flex-1 px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition text-sm"
                  />
                  <select
                    name="otStartPeriod"
                    value={formData.otStartPeriod}
                    onChange={handleChange}
                    className="px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition text-sm bg-white"
                  >
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                  </select>
                </div>
              </div>

              {/* Time Out */}
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                  <ArrowRight className="w-4 h-4 text-red-600 rotate-180" />
                  Time Out <span className="text-red-500">*</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="time"
                    name="otEnd"
                    value={formData.otEnd}
                    onChange={handleChange}
                    required
                    className="flex-1 px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition text-sm"
                  />
                  <select
                    name="otEndPeriod"
                    value={formData.otEndPeriod}
                    onChange={handleChange}
                    className="px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition text-sm bg-white"
                  >
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Calculation Preview */}
            {calculation && (
              <div className="space-y-3">
                <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Clock className="w-5 h-5 text-gray-600" />
                      <span className="text-sm font-medium text-gray-700">Total Worked:</span>
                    </div>
                    <span className="text-lg font-bold text-gray-900">
                      {formatMinutes(calculation.totalWorkedMinutes)}
                    </span>
                  </div>
                  {calculation.lunchDeducted > 0 && (
                    <p className="text-xs text-gray-500 mt-1">
                      (1 hour lunch break deducted)
                    </p>
                  )}
                </div>

                {calculation.showBaseHours && (
                  <div className="p-4 bg-blue-50 rounded-lg border-2 border-blue-200">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-blue-900">
                        Base Hours (Non-OT):
                      </span>
                      <span className="text-lg font-bold text-blue-900">
                        {formatMinutes(calculation.baseMinutes)}
                      </span>
                    </div>
                    <p className="text-xs text-blue-700 mt-1">
                      Regular working hours - not counted as overtime
                    </p>
                  </div>
                )}

                <div className={`p-4 rounded-lg border-2 ${
                  calculation.hasOvertime
                    ? calculation.dayType === 'weekday' 
                      ? 'bg-green-50 border-green-200'
                      : 'bg-amber-50 border-amber-200'
                    : 'bg-orange-50 border-orange-200'
                }`}>
                  <div className="flex items-center justify-between">
                    <span className={`text-sm font-medium ${
                      calculation.hasOvertime
                        ? calculation.dayType === 'weekday'
                          ? 'text-green-900'
                          : 'text-amber-900'
                        : 'text-orange-900'
                    }`}>
                      Overtime ({
                        calculation.dayType === 'weekday' ? 'Weekday' : 
                        calculation.dayType === 'restday' ? 'Rest Day (Sunday)' : 
                        'Public Holiday'
                      }):
                    </span>
                    <span className={`text-lg font-bold ${
                      calculation.hasOvertime
                        ? calculation.dayType === 'weekday'
                          ? 'text-green-900'
                          : 'text-amber-900'
                        : 'text-orange-900'
                    }`}>
                      {calculation.hasOvertime 
                        ? formatMinutes(calculation.overtimeMinutes)
                        : '0h 0m'}
                    </span>
                  </div>
                  
                  <p className={`text-xs mt-2 ${
                    calculation.hasOvertime
                      ? calculation.dayType === 'weekday'
                        ? 'text-green-700'
                        : 'text-amber-700'
                      : 'text-orange-700'
                  }`}>
                    {calculation.explanation}
                  </p>

                  {calculation.dayType === 'weekday' && calculation.hasOvertime && calculation.actualOTMinutes !== calculation.overtimeMinutes && (
                    <div className="mt-2 pt-2 border-t border-green-300">
                      <p className="text-xs text-green-800">
                        <strong>Note:</strong> Actual OT {formatMinutes(calculation.actualOTMinutes)} → Rounded to {formatMinutes(calculation.overtimeMinutes)} (minimum 1.5h rule)
                      </p>
                    </div>
                  )}

                  {calculation.dayType !== 'weekday' && calculation.hasOvertime && (
                    <div className={`mt-3 pt-3 border-t ${
                      calculation.dayType === 'restday' ? 'border-amber-300' : 'border-purple-300'
                    }`}>
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-medium ${
                          calculation.dayType === 'restday' ? 'text-amber-800' : 'text-purple-800'
                        }`}>
                          OT Equivalent (for tracking):
                        </span>
                        <span className={`text-sm font-bold ${
                          calculation.dayType === 'restday' ? 'text-amber-900' : 'text-purple-900'
                        }`}>
                          {formatMinutes(calculation.overtimeEquivalent)}
                        </span>
                      </div>
                      <p className={`text-xs mt-1 ${
                        calculation.dayType === 'restday' ? 'text-amber-600' : 'text-purple-600'
                      }`}>
                        {formatMinutes(calculation.overtimeMinutes)} worked × 2 multiplier
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Lunch Break Toggle */}
            <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  name="deductLunch"
                  checked={formData.deductLunch}
                  onChange={handleChange}
                  className="w-5 h-5 text-indigo-600 rounded focus:ring-2 focus:ring-indigo-500 mt-0.5"
                />
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gray-600" />
                    <span className="text-sm font-medium text-gray-900">Deduct 1hr Lunch Break</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    Automatically subtract 1 hour for lunch
                  </p>
                </div>
              </label>
            </div>

            {/* Notes */}
            <div>
              <label htmlFor="notes" className="block text-sm font-medium text-gray-700 mb-2">
                Notes <span className="text-gray-400 text-xs">(Optional)</span>
              </label>
              <textarea
                id="notes"
                name="notes"
                value={formData.notes}
                onChange={handleChange}
                rows="3"
                placeholder="Add any additional notes about this overtime entry..."
                className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition text-sm resize-none"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-gray-200">
              <button
                type="submit"
                disabled={loading || !selectedWorker}
                className="flex-1 bg-indigo-800 text-white px-4 py-3 rounded-lg font-medium hover:bg-indigo-700 focus:ring-4 focus:ring-indigo-200 transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
              >
                {loading ? (
                  <>
                    <Loader className="w-4 h-4 animate-spin" />
                    Recording...
                  </>
                ) : (
                  <>
                    <Clock className="w-4 h-4" />
                    Record Overtime
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleReset}
                disabled={loading}
                className="px-4 py-3 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition disabled:opacity-50 text-sm"
              >
                Reset Form
              </button>
            </div>
          </form>
        </div>

        {/* Info Card */}
        <div className="bg-blue-50 rounded-lg p-4 mt-6">
          <h3 className="text-sm font-medium text-blue-900 mb-2">Overtime Calculation Rules</h3>
          <ul className="text-xs text-blue-700 space-y-1">
            <li>• <strong>Time Format:</strong> Select hours and minutes, then choose AM or PM for each time</li>
            <li>• <strong>Weekdays (Mon-Sat):</strong> If OT ≤ 1.5h → counted as 1.5h minimum. If OT &gt; 1.5h → actual OT hours counted</li>
            <li>• <strong>Rest Days (Sunday):</strong> NO base hours. All worked hours counted, then × 2 for OT equivalent</li>
            <li>• <strong>Public Holidays:</strong> NO base hours. All worked hours counted, then × 2 for OT equivalent</li>
            <li>• Lunch break (1 hour) is automatically deducted if enabled before calculations</li>
            <li>• Date cannot be in the future - only past and current dates are allowed</li>
            <li>• Maximum 72 hours of paid overtime per month per worker</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
