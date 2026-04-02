import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Plus, Trash2, CheckCircle2, Circle, ListTodo, 
  Calendar as CalendarIcon, Trash, Search, 
  ChevronLeft, ChevronRight, Moon, Sun, 
  Filter, BarChart3, Tag, Flag, CheckCircle
} from 'lucide-react';
import { 
  format, addMonths, subMonths, startOfMonth, 
  endOfMonth, startOfWeek, endOfWeek, isSameMonth, 
  isSameDay, addDays, eachDayOfInterval, isToday,
  parseISO, startOfDay
} from 'date-fns';
import { id } from 'date-fns/locale';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Utility for tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type Priority = 'low' | 'medium' | 'high';
type Category = 'Work' | 'Personal' | 'Shopping' | 'Health' | 'Other';

interface Task {
  id: string;
  text: string;
  completed: boolean;
  priority: Priority;
  category: Category;
  date: string; // ISO string (YYYY-MM-DD)
  isRecurring: boolean; // New: Recurring daily task
  completedDates?: string[]; // New: Dates when recurring task was completed
  createdAt: number;
}

const CATEGORIES: Category[] = ['Work', 'Personal', 'Shopping', 'Health', 'Other'];
const PRIORITIES: { value: Priority; label: string; color: string }[] = [
  { value: 'low', label: 'Rendah', color: 'bg-blue-500' },
  { value: 'medium', label: 'Sedang', color: 'bg-yellow-500' },
  { value: 'high', label: 'Tinggi', color: 'bg-red-500' },
];

export default function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [isLoaded, setIsLoaded] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<Category | 'All'>('All');
  const [darkMode, setDarkMode] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [selectedPriority, setSelectedPriority] = useState<Priority>('medium');
  const [selectedCategory, setSelectedCategory] = useState<Category>('Personal');
  const [isRecurringInput, setIsRecurringInput] = useState(false);

  // Load tasks and theme from localStorage
  useEffect(() => {
    const savedTasks = localStorage.getItem('daily-tasks-v3');
    const savedTheme = localStorage.getItem('theme');
    if (savedTasks) {
      try {
        setTasks(JSON.parse(savedTasks));
      } catch (e) {
        console.error('Failed to parse tasks', e);
      }
    }
    if (savedTheme === 'dark') setDarkMode(true);
    setIsLoaded(true);
  }, []);

  // Save tasks and theme to localStorage
  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem('daily-tasks-v3', JSON.stringify(tasks));
      localStorage.setItem('theme', darkMode ? 'dark' : 'light');
    }
  }, [tasks, darkMode, isLoaded]);

  const addTask = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputValue.trim()) return;

    const newTask: Task = {
      id: crypto.randomUUID(),
      text: inputValue.trim(),
      completed: false,
      priority: selectedPriority,
      category: selectedCategory,
      date: format(selectedDate, 'yyyy-MM-dd'),
      isRecurring: isRecurringInput,
      completedDates: isRecurringInput ? [] : undefined,
      createdAt: Date.now(),
    };

    setTasks([newTask, ...tasks]);
    setInputValue('');
    setIsRecurringInput(false);
  };

  const toggleTask = (id: string) => {
    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    setTasks(tasks.map(task => {
      if (task.id !== id) return task;
      
      if (task.isRecurring) {
        const completedDates = task.completedDates || [];
        const isCompletedToday = completedDates.includes(dateStr);
        return {
          ...task,
          completedDates: isCompletedToday 
            ? completedDates.filter(d => d !== dateStr)
            : [...completedDates, dateStr]
        };
      }
      
      return { ...task, completed: !task.completed };
    }));
  };

  const deleteTask = (id: string) => {
    setTasks(tasks.filter(task => task.id !== id));
  };

  const clearCompleted = () => {
    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    setTasks(tasks.map(task => {
      if (task.isRecurring && task.completedDates?.includes(dateStr)) {
        return {
          ...task,
          completedDates: task.completedDates.filter(d => d !== dateStr)
        };
      }
      return task;
    }).filter(task => {
      if (task.isRecurring) return true;
      return !(task.date === dateStr && task.completed);
    }));
  };

  // Filtered tasks for the selected date
  const filteredTasks = useMemo(() => {
    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    return tasks.filter(task => {
      const matchesDate = task.isRecurring || task.date === dateStr;
      const matchesSearch = task.text.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = filterCategory === 'All' || task.category === filterCategory;
      return matchesDate && matchesSearch && matchesCategory;
    }).map(task => {
      // For recurring tasks, the "completed" status depends on the selected date
      if (task.isRecurring) {
        return {
          ...task,
          completed: task.completedDates?.includes(dateStr) || false
        };
      }
      return task;
    });
  }, [tasks, selectedDate, searchQuery, filterCategory]);

  const completedCount = filteredTasks.filter(t => t.completed).length;
  const progress = filteredTasks.length > 0 ? (completedCount / filteredTasks.length) * 100 : 0;

  // Calendar logic
  const daysInMonth = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const hasTasksOnDate = (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    return tasks.some(t => t.isRecurring || t.date === dateStr);
  };

  const nextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));
  const prevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));

  // Stats logic
  const stats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    const byCategory = CATEGORIES.map(cat => ({
      name: cat,
      count: tasks.filter(t => t.category === cat).length,
      completed: tasks.filter(t => t.category === cat && t.completed).length
    }));
    return { total, completed, byCategory };
  }, [tasks]);

  // Recurring Tasks Report Logic
  const recurringReports = useMemo(() => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    const yesterday = subMonths(new Date(), 0); // Just a helper for date logic
    
    return tasks.filter(t => t.isRecurring).map(task => {
      const completedDates = task.completedDates || [];
      const sortedDates = [...completedDates].sort((a, b) => b.localeCompare(a));
      
      // Calculate Streak
      let streak = 0;
      let checkDate = new Date();
      
      // If not completed today, check from yesterday
      if (!completedDates.includes(format(checkDate, 'yyyy-MM-dd'))) {
        checkDate = addDays(checkDate, -1);
      }
      
      while (completedDates.includes(format(checkDate, 'yyyy-MM-dd'))) {
        streak++;
        checkDate = addDays(checkDate, -1);
      }

      // Last 7 days history
      const history = Array.from({ length: 7 }).map((_, i) => {
        const date = addDays(new Date(), -i);
        const dateStr = format(date, 'yyyy-MM-dd');
        return {
          date: dateStr,
          dayName: format(date, 'EEE', { locale: id }),
          completed: completedDates.includes(dateStr)
        };
      }).reverse();

      return {
        ...task,
        streak,
        history,
        totalCompletions: completedDates.length
      };
    });
  }, [tasks]);

  return (
    <div className={cn(
      "min-h-screen transition-colors duration-300 font-sans",
      darkMode ? "bg-slate-950 text-slate-100" : "bg-slate-50 text-slate-900"
    )}>
      <div className="max-w-6xl mx-auto p-4 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Calendar & Stats */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Calendar Card */}
          <div className={cn(
            "rounded-3xl p-6 shadow-xl border transition-all",
            darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
          )}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-lg font-bold capitalize">
                {format(currentMonth, 'MMMM yyyy', { locale: id })}
              </h2>
              <div className="flex gap-1">
                <button onClick={prevMonth} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors">
                  <ChevronLeft size={18} />
                </button>
                <button onClick={nextMonth} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors">
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-2">
              {['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'].map((day, i) => (
                <div key={i} className="text-center text-[10px] font-bold text-slate-400 uppercase py-2">
                  {day}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {daysInMonth.map((day, i) => {
                const isSelected = isSameDay(day, selectedDate);
                const isCurrentMonth = isSameMonth(day, currentMonth);
                const hasTasks = hasTasksOnDate(day);
                const isTodayDate = isToday(day);

                return (
                  <button
                    key={i}
                    onClick={() => setSelectedDate(day)}
                    className={cn(
                      "relative h-10 w-full rounded-xl flex items-center justify-center text-sm font-medium transition-all",
                      !isCurrentMonth && "opacity-20",
                      isSelected 
                        ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/30 scale-110 z-10" 
                        : "hover:bg-slate-100 dark:hover:bg-slate-800",
                      isTodayDate && !isSelected && "text-indigo-600 border border-indigo-200 dark:border-indigo-800"
                    )}
                  >
                    {format(day, 'd')}
                    {hasTasks && !isSelected && (
                      <div className="absolute bottom-1.5 w-1 h-1 bg-indigo-400 rounded-full" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Consistency Report Card */}
          {recurringReports.length > 0 && (
            <div className={cn(
              "rounded-3xl p-6 shadow-xl border transition-all",
              darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
            )}>
              <div className="flex items-center gap-2 mb-6">
                <CheckCircle className="text-purple-500" size={20} />
                <h2 className="text-lg font-bold">Laporan Konsistensi</h2>
              </div>
              
              <div className="space-y-6">
                {recurringReports.map(report => (
                  <div key={report.id} className="space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <p className="text-sm font-bold truncate max-w-[150px]">{report.text}</p>
                        <p className="text-[10px] text-slate-400 uppercase font-black">{report.category}</p>
                      </div>
                      <div className="flex flex-col items-end">
                        <span className="text-xs font-bold text-purple-500 flex items-center gap-1">
                          <Flag size={10} /> {report.streak} Hari Streak
                        </span>
                        <span className="text-[10px] text-slate-400">Total: {report.totalCompletions}x</span>
                      </div>
                    </div>
                    
                    <div className="flex justify-between gap-1">
                      {report.history.map((h, i) => (
                        <div key={i} className="flex flex-col items-center gap-1">
                          <div className={cn(
                            "w-6 h-6 rounded-lg flex items-center justify-center transition-all",
                            h.completed 
                              ? "bg-purple-500 text-white" 
                              : darkMode ? "bg-slate-800 text-slate-700" : "bg-slate-100 text-slate-300"
                          )}>
                            {h.completed ? <CheckCircle size={12} /> : <Circle size={12} />}
                          </div>
                          <span className="text-[8px] font-bold text-slate-400 uppercase">{h.dayName}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stats Card */}
          <div className={cn(
            "rounded-3xl p-6 shadow-xl border transition-all",
            darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
          )}>
            <div className="flex items-center gap-2 mb-6">
              <BarChart3 className="text-indigo-500" size={20} />
              <h2 className="text-lg font-bold">Statistik Umum</h2>
            </div>
            
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-slate-500">Total Tugas</span>
                <span className="font-bold">{stats.total}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-slate-500">Selesai</span>
                <span className="font-bold text-green-500">{stats.completed}</span>
              </div>
              
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bold text-slate-400 uppercase mb-3">Kategori</p>
                {stats.byCategory.map(cat => (
                  <div key={cat.name} className="mb-3">
                    <div className="flex justify-between text-xs mb-1">
                      <span>{cat.name}</span>
                      <span>{cat.completed}/{cat.count}</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-indigo-500 transition-all duration-500" 
                        style={{ width: `${cat.count > 0 ? (cat.completed / cat.count) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Theme Toggle */}
          <button 
            onClick={() => setDarkMode(!darkMode)}
            className={cn(
              "w-full rounded-2xl p-4 flex items-center justify-center gap-3 font-medium transition-all shadow-lg",
              darkMode ? "bg-slate-800 text-yellow-400" : "bg-white text-slate-600"
            )}
          >
            {darkMode ? <Sun size={20} /> : <Moon size={20} />}
            {darkMode ? "Mode Terang" : "Mode Gelap"}
          </button>
        </div>

        {/* Right Column: Tasks */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Header Section */}
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-3xl font-black tracking-tight mb-1">
                {isToday(selectedDate) 
                  ? `Hari Ini, ${format(selectedDate, 'EEEE, d MMMM', { locale: id })}` 
                  : format(selectedDate, 'EEEE, d MMMM', { locale: id })}
              </h1>
              <p className="text-slate-500 font-medium">
                {filteredTasks.length} tugas untuk dikerjakan
              </p>
            </div>
            
            <div className="flex items-center gap-2">
              <div className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-2xl border transition-all",
                darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
              )}>
                <Search size={18} className="text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Cari tugas..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-transparent border-none outline-none text-sm w-32 md:w-48"
                />
              </div>
              <select 
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value as any)}
                className={cn(
                  "px-4 py-2 rounded-2xl border outline-none text-sm font-medium transition-all",
                  darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-200"
                )}
              >
                <option value="All">Semua Kategori</option>
                {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
              </select>
            </div>
          </header>

          {/* Progress Banner */}
          <div className={cn(
            "rounded-3xl p-6 shadow-xl border relative overflow-hidden transition-all",
            darkMode ? "bg-indigo-900/20 border-indigo-500/20" : "bg-indigo-600 border-indigo-500"
          )}>
            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="text-white">
                <h3 className="text-xl font-bold mb-1">Progres Harian</h3>
                <p className="text-indigo-100 text-sm opacity-80">
                  {completedCount === filteredTasks.length && filteredTasks.length > 0 
                    ? "Luar biasa! Semua tugas selesai." 
                    : `${filteredTasks.length - completedCount} tugas lagi untuk diselesaikan.`}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="relative w-16 h-16 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle
                      cx="32"
                      cy="32"
                      r="28"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill="transparent"
                      className="text-indigo-400/30"
                    />
                    <motion.circle
                      cx="32"
                      cy="32"
                      r="28"
                      stroke="currentColor"
                      strokeWidth="4"
                      fill="transparent"
                      strokeDasharray={175.9}
                      initial={{ strokeDashoffset: 175.9 }}
                      animate={{ strokeDashoffset: 175.9 - (175.9 * progress) / 100 }}
                      className="text-white"
                    />
                  </svg>
                  <span className="absolute text-xs font-bold text-white">{Math.round(progress)}%</span>
                </div>
              </div>
            </div>
            {/* Background decorative elements */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16 blur-2xl" />
            <div className="absolute bottom-0 left-0 w-24 h-24 bg-indigo-400/20 rounded-full -ml-12 -mb-12 blur-xl" />
          </div>

          {/* Add Task Form */}
          <div className={cn(
            "rounded-3xl p-6 shadow-xl border transition-all",
            darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100"
          )}>
            <form onSubmit={addTask} className="space-y-4">
              <div className="relative">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Apa yang ingin Anda kerjakan?"
                  className={cn(
                    "w-full rounded-2xl py-4 pl-6 pr-16 outline-none border-2 transition-all",
                    darkMode 
                      ? "bg-slate-800 border-slate-700 focus:border-indigo-500" 
                      : "bg-slate-50 border-slate-100 focus:border-indigo-500 focus:bg-white"
                  )}
                />
                <button
                  type="submit"
                  disabled={!inputValue.trim()}
                  className="absolute right-2 top-2 bottom-2 px-4 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition-all flex items-center justify-center shadow-lg shadow-indigo-500/20"
                >
                  <Plus size={20} />
                </button>
              </div>
              
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2">
                  <Flag size={14} className="text-slate-400" />
                  <div className="flex gap-1">
                    {PRIORITIES.map(p => (
                      <button
                        key={p.value}
                        type="button"
                        onClick={() => setSelectedPriority(p.value)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all border",
                          selectedPriority === p.value 
                            ? `${p.color} text-white border-transparent shadow-md` 
                            : darkMode ? "bg-slate-800 border-slate-700 text-slate-400" : "bg-white border-slate-200 text-slate-500"
                        )}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
                
                <div className="h-6 w-px bg-slate-200 dark:bg-slate-800 hidden md:block" />
                
                <div className="flex items-center gap-2">
                  <Tag size={14} className="text-slate-400" />
                  <div className="flex gap-1 overflow-x-auto pb-1 no-scrollbar max-w-[200px] md:max-w-none">
                    {CATEGORIES.map(cat => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all whitespace-nowrap border",
                          selectedCategory === cat 
                            ? "bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-900/40 dark:text-indigo-300 dark:border-indigo-800" 
                            : darkMode ? "bg-slate-800 border-slate-700 text-slate-400" : "bg-white border-slate-200 text-slate-500"
                        )}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="h-6 w-px bg-slate-200 dark:bg-slate-800 hidden md:block" />

                <button
                  type="button"
                  onClick={() => setIsRecurringInput(!isRecurringInput)}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all border",
                    isRecurringInput 
                      ? "bg-purple-100 text-purple-700 border-purple-200 dark:bg-purple-900/40 dark:text-purple-300 dark:border-purple-800"
                      : darkMode ? "bg-slate-800 border-slate-700 text-slate-400" : "bg-white border-slate-200 text-slate-500"
                  )}
                >
                  <ListTodo size={12} />
                  Tugas Wajib Harian
                </button>
              </div>
            </form>
          </div>

          {/* Task List */}
          <div className="space-y-4 pb-12">
            <div className="flex items-center justify-between px-2">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-[0.2em]">Daftar Kegiatan</h2>
              {completedCount > 0 && (
                <button 
                  onClick={clearCompleted}
                  className="text-xs font-bold text-indigo-500 hover:text-indigo-600 flex items-center gap-1.5 transition-colors"
                >
                  <Trash size={12} />
                  Bersihkan yang Selesai
                </button>
              )}
            </div>

            <AnimatePresence mode="popLayout">
              {filteredTasks.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className={cn(
                    "rounded-3xl p-12 text-center border-2 border-dashed transition-all",
                    darkMode ? "bg-slate-900/50 border-slate-800" : "bg-white border-slate-100"
                  )}
                >
                  <div className="inline-flex items-center justify-center w-16 h-16 rounded-3xl bg-indigo-50 dark:bg-indigo-900/20 text-indigo-500 mb-4">
                    <ListTodo size={32} />
                  </div>
                  <h3 className="text-lg font-bold mb-1">Tidak ada tugas</h3>
                  <p className="text-slate-500 text-sm max-w-[200px] mx-auto">
                    {searchQuery ? "Coba cari dengan kata kunci lain." : "Nikmati harimu atau tambahkan kegiatan baru!"}
                  </p>
                </motion.div>
              ) : (
                filteredTasks.map((task) => (
                  <motion.div
                    key={task.id}
                    layout
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className={cn(
                      "group relative flex items-center gap-4 p-5 rounded-3xl border transition-all",
                      darkMode ? "bg-slate-900 border-slate-800" : "bg-white border-slate-100 shadow-sm hover:shadow-md",
                      task.completed && "opacity-60"
                    )}
                  >
                    {/* Priority Indicator */}
                    <div className={cn(
                      "absolute left-0 top-1/2 -translate-y-1/2 w-1.5 h-10 rounded-r-full",
                      PRIORITIES.find(p => p.value === task.priority)?.color
                    )} />

                    <button
                      onClick={() => toggleTask(task.id)}
                      className={cn(
                        "flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center transition-all",
                        task.completed 
                          ? "bg-green-500 text-white shadow-lg shadow-green-500/30" 
                          : darkMode ? "bg-slate-800 text-slate-600 hover:text-indigo-500" : "bg-slate-50 text-slate-300 hover:text-indigo-500"
                      )}
                    >
                      {task.completed ? <CheckCircle size={20} /> : <Circle size={20} />}
                    </button>
                    
                    <div className="flex-grow min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={cn(
                          "text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md",
                          darkMode ? "bg-slate-800 text-slate-400" : "bg-slate-100 text-slate-500"
                        )}>
                          {task.category}
                        </span>
                        <span className={cn(
                          "text-[9px] font-bold uppercase tracking-wider",
                          task.priority === 'high' ? "text-red-500" : task.priority === 'medium' ? "text-yellow-500" : "text-blue-500"
                        )}>
                          • {task.priority}
                        </span>
                        {task.isRecurring && (
                          <span className="text-[9px] font-bold uppercase tracking-wider text-purple-500 flex items-center gap-1">
                            • <ListTodo size={10} /> Wajib Harian
                          </span>
                        )}
                      </div>
                      <p className={cn(
                        "text-base font-medium transition-all truncate",
                        task.completed ? "text-slate-500 line-through" : "text-slate-700 dark:text-slate-200"
                      )}>
                        {task.text}
                      </p>
                    </div>

                    <button
                      onClick={() => deleteTask(task.id)}
                      className="opacity-0 group-hover:opacity-100 p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl transition-all"
                    >
                      <Trash2 size={18} />
                    </button>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}
