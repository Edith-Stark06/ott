// pages/dashboard/history.jsx
import { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  History as HistoryIcon,
  Calendar,
  User,
  Loader,
  AlertCircle,
  Trash2,
  ChevronDown,
  Briefcase,
  TrendingUp,
  FileText,
  RefreshCw,
  X,
  Edit2,
  Eye,
  Plus,
  CheckCircle,
  Sun,
  DollarSign,
  ArrowRight,
  ArrowLeft,
  Coffee,
} from 'lucide-react';
import API from '@/lib/api';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export default function History() {
  // State management
  const [workers, setWorkers] = useState([]);
  const [loadingWorkers, setLoadingWorkers] = useState(true);
  const [selectedWorkerId, setSelectedWorkerId] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [allWorkLogs, setAllWorkLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [monthlySummary, setMonthlySummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Modal states
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [viewModal, setViewModal] = useState(null);
  const [editModal, setEditModal] = useState(null);
  const [updating, setUpdating] = useState(false);
  const [addModal, setAddModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Edit form state
  const [editForm, setEditForm] = useState({
    otStart: '',
    otEnd: '',
    deductLunch: true,
    isPublicHoliday: false,
    notes: '',
  });

  // Add form state
  const [addForm, setAddForm] = useState({
    otStart: '08:00',
    otEnd: '',
    deductLunch: true,
    isPublicHoliday: false,
    notes: '',
  });

  // Helper function to get current date
  const getCurrentDateLocal = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  useEffect(() => {
    fetchWorkers();
  }, []);

  useEffect(() => {
    if (selectedWorkerId) {
      fetchAllWorkLogs();
    } else {
      setAllWorkLogs([]);
      setMonthlySummary(null);
    }
  }, [selectedWorkerId]);

  useEffect(() => {
    if (selectedWorkerId) {
      fetchMonthlySummary();
    }
  }, [selectedWorkerId, selectedDate]);

  const fetchWorkers = async () => {
    setLoadingWorkers(true);
    try {
      const response = await API.get('/workers');
      setWorkers(response.data.workers || []);
    } catch (err) {
      console.error('Error fetching workers:', err);
      setError('Failed to load workers');
    } finally {
      setLoadingWorkers(false);
    }
  };

  const fetchAllWorkLogs = async () => {
    if (!selectedWorkerId) return;

    setLoadingLogs(true);
    setError('');

    try {
      const response = await API.get(`/worklogs/${selectedWorkerId}`);
      const logs = response.data.logs || [];
      logs.sort((a, b) => new Date(b.date) - new Date(a.date));
      setAllWorkLogs(logs);
    } catch (err) {
      console.error('Error fetching work logs:', err);
      setError(err.response?.data?.message || 'Failed to load work logs');
      setAllWorkLogs([]);
    } finally {
      setLoadingLogs(false);
    }
  };

  const fetchMonthlySummary = async () => {
    if (!selectedWorkerId) return;

    setLoadingSummary(true);

    try {
      const date = selectedDate ? new Date(selectedDate) : new Date();
      const month = date.getMonth() + 1;
      const year = date.getFullYear();

      const response = await API.get(`/worklogs/summary/${selectedWorkerId}`, {
        params: { month, year },
      });

      setMonthlySummary({
        ...response.data.currentMonth,
        monthName: MONTHS[month - 1],
        year,
      });
    } catch (err) {
      console.error('Error fetching monthly summary:', err);
      setMonthlySummary(null);
    } finally {
      setLoadingSummary(false);
    }
  };

  const handleDeleteLog = async (logId) => {
    setDeleting(true);
    try {
      await API.delete(`/worklogs/${logId}`);
      setAllWorkLogs((prev) => prev.filter((log) => log._id !== logId));
      fetchMonthlySummary();
      setDeleteConfirm(null);
      setSuccess('Entry deleted successfully!');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      console.error('Error deleting log:', err);
      setError(err.response?.data?.message || 'Failed to delete entry');
    } finally {
      setDeleting(false);
    }
  };

  const handleEdit = (log) => {
    setEditModal(log);
    setEditForm({
      otStart: log.otStart,
      otEnd: log.otEnd,
      deductLunch: true,
      isPublicHoliday: log.dayType === 'publicholiday',
      notes: log.notes || '',
    });
  };

  const handleEditChange = (e) => {
    const { name, value, type, checked } = e.target;
    setEditForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setUpdating(true);

    try {
      await API.put(`/worklogs/${editModal._id}`, editForm);
      setSuccess('Entry updated successfully!');
      setEditModal(null);
      fetchAllWorkLogs();
      fetchMonthlySummary();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update entry');
    } finally {
      setUpdating(false);
    }
  };

  const handleAddChange = (e) => {
    const { name, value, type, checked } = e.target;
    setAddForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }));
  };

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const payload = {
        workerId: selectedWorkerId,
        date: selectedDate,
        otStart: addForm.otStart,
        otEnd: addForm.otEnd,
        deductLunch: addForm.deductLunch,
        isPublicHoliday: addForm.isPublicHoliday,
        notes: addForm.notes.trim(),
      };

      await API.post('/worklogs', payload);
      setSuccess('Overtime entry added successfully!');
      setAddModal(false);
      setAddForm({
        otStart: '08:00',
        otEnd: '',
        deductLunch: true,
        isPublicHoliday: false,
        notes: '',
      });
      fetchAllWorkLogs();
      fetchMonthlySummary();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to add entry');
    } finally {
      setSubmitting(false);
    }
  };

  const handleWorkerChange = (e) => {
    setSelectedWorkerId(e.target.value);
    setAllWorkLogs([]);
    setMonthlySummary(null);
    setError('');
    setSuccess('');
  };

  const handleDateChange = (e) => {
    setSelectedDate(e.target.value);
    setError('');
    setSuccess('');
  };

  const clearFilters = () => {
    setSelectedDate('');
  };

  const selectedWorker = useMemo(() => {
    return workers.find((w) => w._id === selectedWorkerId);
  }, [workers, selectedWorkerId]);

  const filteredWorkLogs = useMemo(() => {
    if (!selectedDate) {
      return allWorkLogs;
    }

    return allWorkLogs.filter((log) => {
      try {
        const logDate = new Date(log.date);
        const logYear = logDate.getFullYear();
        const logMonth = String(logDate.getMonth() + 1).padStart(2, '0');
        const logDay = String(logDate.getDate()).padStart(2, '0');
        const logDateString = `${logYear}-${logMonth}-${logDay}`;
        return logDateString === selectedDate;
      } catch (error) {
        console.error('Error parsing date:', log.date, error);
        return false;
      }
    });
  }, [allWorkLogs, selectedDate]);

  const displayTotals = useMemo(() => {
    const totalWorkedMinutes = filteredWorkLogs.reduce((sum, log) => sum + (log.totalWorkedMinutes || 0), 0);
    const totalOTMinutes = filteredWorkLogs.reduce((sum, log) => sum + (log.durationMinutes || 0), 0);
    const totalPaidMinutes = filteredWorkLogs.reduce((sum, log) => sum + (log.paidMinutes || 0), 0);
    const totalUnpaidMinutes = filteredWorkLogs.reduce((sum, log) => sum + (log.unpaidMinutes || 0), 0);
    const totalPayAmount = filteredWorkLogs.reduce((sum, log) => sum + (log.overtimePayAmount || 0), 0);

    return {
      totalWorkedHours: (totalWorkedMinutes / 60).toFixed(1),
      totalOTHours: (totalOTMinutes / 60).toFixed(1),
      totalPaidHours: (totalPaidMinutes / 60).toFixed(1),
      totalUnpaidHours: (totalUnpaidMinutes / 60).toFixed(1),
      totalPayAmount: totalPayAmount.toFixed(2),
      entries: filteredWorkLogs.length,
    };
  }, [filteredWorkLogs]);

  const formatTime = (timeStr) => {
    if (!timeStr) return '—';
    if (timeStr.includes('T')) {
      return new Date(timeStr).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      });
    }
    return timeStr;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch (error) {
      return dateStr;
    }
  };

  const formatDuration = (minutes) => {
    if (!minutes || minutes === 0) return '0h 0m';
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hrs}h ${mins}m`;
  };

  const getDayTypeLabel = (dayType) => {
    switch (dayType) {
      case 'weekday':
        return 'Weekday';
      case 'restday':
        return 'Rest Day';
      case 'publicholiday':
        return 'Public Holiday';
      default:
        return dayType;
    }
  };

  const getDayTypeBadgeColor = (dayType) => {
    switch (dayType) {
      case 'weekday':
        return 'bg-blue-100 text-blue-700';
      case 'restday':
        return 'bg-purple-100 text-purple-700';
      case 'publicholiday':
        return 'bg-red-100 text-red-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const getOvertimeRateText = (log) => {
    if (log.dayType === 'weekday') {
      return '1.5x rate';
    } else if (log.dayType === 'restday') {
      const hours = log.totalWorkedMinutes / 60;
      if (hours <= 4) return '1 day salary';
      if (hours <= 8) return '2 days salary';
      return '2 days + 1.5x';
    } else if (log.dayType === 'publicholiday') {
      return 'Extra day + 1.5x';
    }
    return 'N/A';
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6 lg:mt-0 mt-10">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="bg-indigo-800 rounded-xl p-4 md:p-6 mb-6 text-white">
          <div className="flex items-center gap-3 md:gap-4">
            <div className="w-10 h-10 md:w-12 md:h-12 bg-white/10 rounded-xl flex items-center justify-center shrink-0">
              <HistoryIcon className="w-5 h-5 md:w-6 md:h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl md:text-2xl font-bold">Time Entry History</h1>
              <p className="text-gray-300 text-xs md:text-sm">View and manage all recorded time entries</p>
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg p-3 md:p-4 mb-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-red-800">Error</p>
              <p className="text-sm text-red-700 wrap-break-words">{error}</p>
            </div>
            <button onClick={() => setError('')} className="text-red-400 hover:text-red-600 shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Success Alert */}
        {success && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-3 md:p-4 mb-6 flex items-start gap-3">
            <CheckCircle className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-green-800">Success</p>
              <p className="text-sm text-green-700 wrap-break-words">{success}</p>
            </div>
            <button onClick={() => setSuccess('')} className="text-green-400 hover:text-green-600 shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Filters */}
        <div className="bg-white rounded-xl shadow-sm p-4 md:p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Worker Select */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Worker</label>
              {loadingWorkers ? (
                <div className="w-full px-3 py-2.5 border border-gray-300 rounded-lg flex items-center gap-2 text-gray-500 text-sm">
                  <Loader className="w-4 h-4 animate-spin" />
                  Loading workers...
                </div>
              ) : (
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                  <select
                    value={selectedWorkerId}
                    onChange={handleWorkerChange}
                    className="w-full pl-9 pr-8 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition bg-white text-gray-700 text-sm appearance-none cursor-pointer"
                  >
                    <option value="">Select a worker</option>
                    {workers.map((worker) => (
                      <option key={worker._id} value={worker._id}>
                        {worker.name} {worker.employeeId ? `(${worker.employeeId})` : ''} - {worker.department}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
              )}
            </div>

            {/* Date Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Filter by Date</label>
              <div className="relative">
                <Calendar className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={handleDateChange}
                  max={getCurrentDateLocal()}
                  className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition text-sm"
                />
              </div>
              {selectedDate && (
                <button
                  onClick={clearFilters}
                  className="mt-2 text-xs md:text-sm text-indigo-600 hover:text-indigo-800"
                >
                  Clear date filter (show all)
                </button>
              )}
            </div>
          </div>

          {/* Selected Worker Info */}
          {selectedWorker && (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <div className="flex flex-wrap items-center gap-3 md:gap-4 text-xs md:text-sm text-gray-600">
                <span className="flex items-center gap-1">
                  <User className="w-4 h-4" />
                  {selectedWorker.name}
                </span>
                <span className="flex items-center gap-1">
                  <Briefcase className="w-4 h-4" />
                  {selectedWorker.department}
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  Base: {selectedWorker.baseHoursPerDay || 8}h/day
                </span>
                <span className="flex items-center gap-1">
                  <DollarSign className="w-4 h-4" />
                  SGD ${selectedWorker.monthlySalary}/mo
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Stats Cards */}
        {selectedWorkerId && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-white border-2 border-blue-100 rounded-xl p-4 md:p-5">
              <p className="text-blue-600 text-xs md:text-sm font-medium mb-1">Total Worked</p>
              <p className="text-2xl md:text-3xl font-bold text-blue-700">
                {loadingLogs ? '—' : displayTotals.totalWorkedHours}h
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {selectedDate ? `On ${formatDate(selectedDate)}` : `All entries (${filteredWorkLogs.length})`}
              </p>
            </div>

            <div className="bg-white border-2 border-emerald-100 rounded-xl p-4 md:p-5">
              <p className="text-emerald-600 text-xs md:text-sm font-medium mb-1">Total OT</p>
              <p className="text-2xl md:text-3xl font-bold text-emerald-700">
                {loadingLogs ? '—' : displayTotals.totalOTHours}h
              </p>
              <p className="text-xs text-gray-500 mt-1">Overtime hours worked</p>
            </div>

            <div className="bg-white border-2 border-amber-100 rounded-xl p-4 md:p-5">
              <p className="text-amber-600 text-xs md:text-sm font-medium mb-1">Paid / Unpaid</p>
              <p className="text-xl md:text-2xl font-bold text-amber-700">
                {displayTotals.totalPaidHours}h / {displayTotals.totalUnpaidHours}h
              </p>
              <p className="text-xs text-gray-500 mt-1">OT breakdown</p>
            </div>

            <div className="bg-white border-2 border-green-100 rounded-xl p-4 md:p-5">
              <p className="text-green-600 text-xs md:text-sm font-medium mb-1">Total OT Pay</p>
              <p className="text-xl md:text-2xl font-bold text-green-700">SGD ${displayTotals.totalPayAmount}</p>
              <p className="text-xs text-gray-500 mt-1">Payment amount</p>
            </div>
          </div>
        )}

        {/* Work Logs Section */}
        <div className="bg-white rounded-xl shadow-sm overflow-hidden mb-6">
          <div className="px-4 md:px-6 py-4 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-base md:text-lg font-semibold text-gray-900">
                {selectedDate ? `Entries for ${formatDate(selectedDate)}` : 'All Entries'}
              </h2>
              {selectedWorkerId && (
                <p className="text-xs text-gray-500 mt-1">
                  Showing {filteredWorkLogs.length} {filteredWorkLogs.length === 1 ? 'entry' : 'entries'}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              {selectedWorkerId && selectedDate && (
                <button
                  onClick={() => setAddModal(true)}
                  className="inline-flex items-center gap-2 px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  Add Entry
                </button>
              )}
              {selectedWorkerId && (
                <button
                  onClick={fetchAllWorkLogs}
                  disabled={loadingLogs}
                  className="inline-flex items-center gap-2 px-3 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition disabled:opacity-50 text-sm"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingLogs ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              )}
            </div>
          </div>

          {loadingLogs ? (
            <div className="flex items-center justify-center py-16 md:py-20">
              <div className="flex flex-col items-center gap-3">
                <Loader className="w-8 h-8 text-indigo-600 animate-spin" />
                <p className="text-sm text-gray-500">Loading entries...</p>
              </div>
            </div>
          ) : !selectedWorkerId ? (
            <div className="flex flex-col items-center justify-center py-16 md:py-20 px-4 text-center">
              <User className="w-10 h-10 md:w-12 md:h-12 text-gray-300 mb-3" />
              <p className="text-gray-500 font-medium">Select a worker</p>
              <p className="text-xs md:text-sm text-gray-400">Choose a worker to view their time entries</p>
            </div>
          ) : filteredWorkLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 md:py-20 px-4 text-center">
              <Clock className="w-10 h-10 md:w-12 md:h-12 text-gray-300 mb-3" />
              <p className="text-gray-500 font-medium">No entries found</p>
              <p className="text-xs md:text-sm text-gray-400">
                {selectedDate
                  ? `No overtime recorded on ${formatDate(selectedDate)}`
                  : 'No overtime entries for this worker'}
              </p>
              {selectedDate && (
                <button
                  onClick={() => setAddModal(true)}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  Add Entry for {formatDate(selectedDate)}
                </button>
              )}
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredWorkLogs.map((log) => (
                <div key={log._id} className="px-4 md:px-6 py-3 md:py-4 hover:bg-gray-50 transition">
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="text-sm font-medium text-gray-900">{formatDate(log.date)}</span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded whitespace-nowrap ${getDayTypeBadgeColor(
                            log.dayType
                          )}`}
                        >
                          {getDayTypeLabel(log.dayType)}
                        </span>
                        <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded whitespace-nowrap">
                          {formatTime(log.otStart)} → {formatTime(log.otEnd)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 md:gap-4 text-xs md:text-sm">
                        {log.totalWorkedMinutes > 0 && (
                          <span className="flex items-center gap-1 text-gray-600">
                            <Briefcase className="w-4 h-4" />
                            Worked: {formatDuration(log.totalWorkedMinutes)}
                          </span>
                        )}
                        <span className="flex items-center gap-1 text-emerald-600 font-medium">
                          <TrendingUp className="w-4 h-4" />
                          OT: {formatDuration(log.durationMinutes)}
                        </span>
                        {log.paidMinutes > 0 && (
                          <span className="text-blue-600">Paid: {formatDuration(log.paidMinutes)}</span>
                        )}
                        {log.unpaidMinutes > 0 && (
                          <span className="text-red-600">Unpaid: {formatDuration(log.unpaidMinutes)}</span>
                        )}
                        <span className="flex items-center gap-1 text-green-600 font-semibold">
                          <DollarSign className="w-4 h-4" />
                          SGD ${(log.overtimePayAmount || 0).toFixed(2)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 mt-2 text-xs text-gray-500">
                        <span>Rate: {getOvertimeRateText(log)}</span>
                      </div>

                      {log.notes && (
                        <div className="mt-2 flex items-start gap-2 text-xs md:text-sm text-gray-500">
                          <FileText className="w-4 h-4 shrink-0 mt-0.5" />
                          <span className="wrap-break-words">{log.notes}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex lg:flex-col gap-2 self-start">
                      <button
                        onClick={() => setViewModal(log)}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                        title="View details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleEdit(log)}
                        className="p-2 text-amber-600 hover:bg-amber-50 rounded-lg transition"
                        title="Edit entry"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteConfirm(log._id)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                        title="Delete entry"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Monthly Summary */}
        {selectedWorkerId && monthlySummary && (
          <div className="bg-white rounded-xl shadow-sm p-4 md:p-6 mb-6">
            <h3 className="text-base md:text-lg font-semibold text-gray-900 mb-4">
              Monthly Summary - {monthlySummary.monthName} {monthlySummary.year}
            </h3>

            {loadingSummary ? (
              <div className="flex items-center gap-2 text-gray-500 text-sm">
                <Loader className="w-4 h-4 animate-spin" />
                Loading summary...
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                  <div className="p-3 md:p-4 bg-gray-50 rounded-lg">
                    <p className="text-xs text-gray-500 mb-1">Total OT</p>
                    <p className="text-lg md:text-xl font-bold text-gray-900">
                      {((monthlySummary.totalOvertimeMinutes || 0) / 60).toFixed(1)}h
                    </p>
                  </div>
                  <div className="p-3 md:p-4 bg-emerald-50 rounded-lg">
                    <p className="text-xs text-emerald-600 mb-1">Paid OT</p>
                    <p className="text-lg md:text-xl font-bold text-emerald-700">
                      {((monthlySummary.totalPaidMinutes || 0) / 60).toFixed(1)}h
                    </p>
                  </div>
                  <div className="p-3 md:p-4 bg-red-50 rounded-lg">
                    <p className="text-xs text-red-600 mb-1">Unpaid OT</p>
                    <p className="text-lg md:text-xl font-bold text-red-700">
                      {((monthlySummary.totalUnpaidMinutes || 0) / 60).toFixed(1)}h
                    </p>
                  </div>
                  <div className="p-3 md:p-4 bg-blue-50 rounded-lg">
                    <p className="text-xs text-blue-600 mb-1">Remaining Paid</p>
                    <p className="text-lg md:text-xl font-bold text-blue-700">
                      {((monthlySummary.remainingPaidMinutes || 0) / 60).toFixed(1)}h
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs md:text-sm mb-2">
                    <span className="text-gray-600">Monthly Paid OT Limit Progress</span>
                    <span className="font-medium text-gray-900">
                      {((monthlySummary.totalPaidMinutes || 0) / 60).toFixed(1)} / 72h
                    </span>
                  </div>
                  <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        (monthlySummary.totalPaidMinutes || 0) >= 72 * 60
                          ? 'bg-red-500'
                          : (monthlySummary.totalPaidMinutes || 0) >= 72 * 60 * 0.9
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{
                        width: `${Math.min(((monthlySummary.totalPaidMinutes || 0) / (72 * 60)) * 100, 100)}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Total Pay for Month */}
                <div className="mt-4 p-4 bg-green-50 rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-green-900">Total OT Pay (Month)</span>
                    <span className="text-xl font-bold text-green-700">
                      SGD ${(monthlySummary.totalPayAmount || 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* Info Card */}
        <div className="bg-blue-50 rounded-lg p-4">
          <h3 className="text-sm font-medium text-blue-900 mb-2">History Information</h3>
          <ul className="text-xs text-blue-700 space-y-1">
            <li>• Select a worker to view all their overtime entries</li>
            <li>• Use date filter to view entries for a specific day</li>
            <li>• Click "Add Entry" button when date is selected to add new overtime</li>
            <li>• Stats cards show totals for currently filtered view</li>
            <li>• Click View, Edit, or Delete icons on each entry to manage</li>
            <li>• Monthly summary shows totals for the selected month</li>
            <li>• Maximum paid overtime is 72 hours per month</li>
          </ul>
        </div>

        {/* View Modal */}
        {viewModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Eye className="w-5 h-5 text-indigo-600" />
                  Overtime Entry Details
                </h3>
                <button onClick={() => setViewModal(null)} className="text-gray-400 hover:text-gray-600 transition">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Date</p>
                    <p className="text-sm font-medium text-gray-900">{formatDate(viewModal.date)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Day Type</p>
                    <span
                      className={`text-xs px-2 py-1 rounded inline-block ${getDayTypeBadgeColor(viewModal.dayType)}`}
                    >
                      {getDayTypeLabel(viewModal.dayType)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Time In</p>
                    <p className="text-sm font-medium text-gray-900">{formatTime(viewModal.otStart)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Time Out</p>
                    <p className="text-sm font-medium text-gray-900">{formatTime(viewModal.otEnd)}</p>
                  </div>
                </div>

                <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Total Worked</span>
                    <span className="text-sm font-semibold text-gray-900">
                      {formatDuration(viewModal.totalWorkedMinutes)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-gray-600">Base Hours Deducted</span>
                    <span className="text-sm font-semibold text-gray-900">
                      {formatDuration(viewModal.baseMinutesDeducted)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center border-t pt-3">
                    <span className="text-sm font-medium text-gray-900">Actual Overtime</span>
                    <span className="text-sm font-bold text-indigo-600">
                      {formatDuration(viewModal.durationMinutes)}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-green-50 rounded-lg p-4">
                    <p className="text-xs text-green-600 mb-1">Paid OT</p>
                    <p className="text-lg font-bold text-green-700">{formatDuration(viewModal.paidMinutes)}</p>
                  </div>
                  <div className="bg-amber-50 rounded-lg p-4">
                    <p className="text-xs text-amber-600 mb-1">Unpaid OT</p>
                    <p className="text-lg font-bold text-amber-700">{formatDuration(viewModal.unpaidMinutes)}</p>
                  </div>
                </div>

                <div className="bg-emerald-50 rounded-lg p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm text-emerald-700">OT Rate</span>
                    <span className="text-sm font-semibold text-emerald-800">{getOvertimeRateText(viewModal)}</span>
                  </div>
                  <div className="flex justify-between items-center border-t border-emerald-200 pt-2">
                    <span className="text-sm font-medium text-emerald-900">Total OT Pay</span>
                    <span className="text-xl font-bold text-emerald-700">
                      SGD ${(viewModal.overtimePayAmount || 0).toFixed(2)}
                    </span>
                  </div>
                </div>

                {viewModal.notes && (
                  <div>
                    <p className="text-xs text-gray-500 mb-1">Notes</p>
                    <p className="text-sm text-gray-700 bg-gray-50 rounded-lg p-3">{viewModal.notes}</p>
                  </div>
                )}

                <div className="text-xs text-gray-400 pt-2 border-t space-y-1">
                  <p>Created: {new Date(viewModal.createdAt).toLocaleString()}</p>
                  {viewModal.updatedAt !== viewModal.createdAt && (
                    <p>Updated: {new Date(viewModal.updatedAt).toLocaleString()}</p>
                  )}
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => setViewModal(null)}
                  className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition text-sm font-medium"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Edit Modal */}
        {editModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Edit2 className="w-5 h-5 text-amber-600" />
                  Edit Overtime Entry
                </h3>
                <button onClick={() => setEditModal(null)} className="text-gray-400 hover:text-gray-600 transition">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleUpdate} className="space-y-4">
                <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-600">
                  <p>
                    <strong>Date:</strong> {formatDate(editModal.date)}
                  </p>
                  <p>
                    <strong>Worker:</strong> {selectedWorker?.name}
                  </p>
                </div>

                <div>
                  <label htmlFor="edit-otStart" className="block text-sm font-medium text-gray-700 mb-1.5">
                    Time In
                  </label>
                  <div className="relative">
                    <ArrowRight className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input
                      type="time"
                      id="edit-otStart"
                      name="otStart"
                      value={editForm.otStart}
                      onChange={handleEditChange}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="edit-otEnd" className="block text-sm font-medium text-gray-700 mb-1.5">
                    Time Out
                  </label>
                  <div className="relative">
                    <ArrowLeft className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input
                      type="time"
                      id="edit-otEnd"
                      name="otEnd"
                      value={editForm.otEnd}
                      onChange={handleEditChange}
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-sm"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="edit-deductLunch"
                    name="deductLunch"
                    checked={editForm.deductLunch}
                    onChange={handleEditChange}
                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                  />
                  <label htmlFor="edit-deductLunch" className="text-sm text-gray-700 flex items-center gap-1">
                    <Coffee className="w-4 h-4 text-amber-600" />
                    Deduct 1hr lunch break
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="edit-isPublicHoliday"
                    name="isPublicHoliday"
                    checked={editForm.isPublicHoliday}
                    onChange={handleEditChange}
                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                  />
                  <label htmlFor="edit-isPublicHoliday" className="text-sm text-gray-700 flex items-center gap-1">
                    <Sun className="w-4 h-4 text-amber-600" />
                    Mark as public holiday
                  </label>
                </div>

                <div>
                  <label htmlFor="edit-notes" className="block text-sm font-medium text-gray-700 mb-1.5">
                    Notes
                  </label>
                  <textarea
                    id="edit-notes"
                    name="notes"
                    value={editForm.notes}
                    onChange={handleEditChange}
                    rows="3"
                    placeholder="Add notes..."
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none text-sm"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditModal(null)}
                    disabled={updating}
                    className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition disabled:opacity-50 text-sm font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={updating}
                    className="flex-1 px-4 py-2.5 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition disabled:opacity-50 flex items-center justify-center gap-2 text-sm font-medium"
                  >
                    {updating ? (
                      <>
                        <Loader className="w-4 h-4 animate-spin" />
                        Updating...
                      </>
                    ) : (
                      <>
                        <Edit2 className="w-4 h-4" />
                        Update Entry
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add Modal */}
        {addModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Plus className="w-5 h-5 text-indigo-600" />
                  Add Overtime Entry
                </h3>
                <button onClick={() => setAddModal(false)} className="text-gray-400 hover:text-gray-600 transition">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAddSubmit} className="space-y-4">
                <div className="bg-gray-50 rounded-lg p-3 text-sm text-gray-600">
                  <p>
                    <strong>Date:</strong> {formatDate(selectedDate)}
                  </p>
                  <p>
                    <strong>Worker:</strong> {selectedWorker?.name}
                  </p>
                </div>

                <div>
                  <label htmlFor="add-otStart" className="block text-sm font-medium text-gray-700 mb-1.5">
                    Time In
                  </label>
                  <div className="relative">
                    <ArrowRight className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input
                      type="time"
                      id="add-otStart"
                      name="otStart"
                      value={addForm.otStart}
                      onChange={handleAddChange}
                      required
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="add-otEnd" className="block text-sm font-medium text-gray-700 mb-1.5">
                    Time Out
                  </label>
                  <div className="relative">
                    <ArrowLeft className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <input
                      type="time"
                      id="add-otEnd"
                      name="otEnd"
                      value={addForm.otEnd}
                      onChange={handleAddChange}
                      required
                      className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none text-sm"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="add-deductLunch"
                    name="deductLunch"
                    checked={addForm.deductLunch}
                    onChange={handleAddChange}
                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                  />
                  <label htmlFor="add-deductLunch" className="text-sm text-gray-700 flex items-center gap-1">
                    <Coffee className="w-4 h-4 text-amber-600" />
                    Deduct 1hr lunch break
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="add-isPublicHoliday"
                    name="isPublicHoliday"
                    checked={addForm.isPublicHoliday}
                    onChange={handleAddChange}
                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                  />
                  <label htmlFor="add-isPublicHoliday" className="text-sm text-gray-700 flex items-center gap-1">
                    <Sun className="w-4 h-4 text-amber-600" />
                    Mark as public holiday
                  </label>
                </div>

                <div>
                  <label htmlFor="add-notes" className="block text-sm font-medium text-gray-700 mb-1.5">
                    Notes <span className="text-gray-400 text-xs">(Optional)</span>
                  </label>
                  <textarea
                    id="add-notes"
                    name="notes"
                    value={addForm.notes}
                    onChange={handleAddChange}
                    rows="3"
                    placeholder="Add notes..."
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none resize-none text-sm"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setAddModal(false)}
                    disabled={submitting}
                    className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition disabled:opacity-50 text-sm font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 px-4 py-2.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition disabled:opacity-50 flex items-center justify-center gap-2 text-sm font-medium"
                  >
                    {submitting ? (
                      <>
                        <Loader className="w-4 h-4 animate-spin" />
                        Adding...
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        Add Entry
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Delete Modal */}
        {deleteConfirm && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center shrink-0">
                  <AlertCircle className="w-5 h-5 text-red-600" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900">Delete Entry</h3>
              </div>

              <p className="text-gray-600 mb-6 text-sm">
                Are you sure you want to delete this time entry? This action cannot be undone and will update the
                monthly overtime totals.
              </p>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  disabled={deleting}
                  className="flex-1 px-4 py-2.5 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition disabled:opacity-50 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDeleteLog(deleteConfirm)}
                  disabled={deleting}
                  className="flex-1 px-4 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition disabled:opacity-50 flex items-center justify-center gap-2 text-sm font-medium"
                >
                  {deleting ? (
                    <>
                      <Loader className="w-4 h-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
