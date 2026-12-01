"use client";

import { useEffect, useState, useMemo, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "../supabaseClient";
import { formatGenderIdentity, getAgeFromDateOfBirth } from "../utils/patientProfile";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";

interface PainEntry {
  pain_date: string;
  pain_level: number;
  notes: string | null;
}

interface Medication {
  id: string;
  name: string;
  dosage: string | null;
  created_at?: string;
  archived_at?: string | null;
}

interface PatientProfile {
  date_of_birth: string | null;
  gender_identity: string | null;
  allergies: string | null;
}

interface Diagnosis {
  name: string;
  diagnosed_at: string | null;
}

const formatDate = (dateStr: string) => {
  const d = new Date(dateStr + "T12:00:00");
  return `${d.getDate().toString().padStart(2, '0')}/${(d.getMonth()+1).toString().padStart(2,'0')}/${d.getFullYear()}`;
};

type ReportPreset = 'thisMonth' | 'lastMonth' | 'last30' | 'last3m' | 'last6m' | 'allYear';

interface ReportStats {
  avg: string;
  painFree: number;
  highPain: number;
  days: number;
}

interface ReportChartEntry {
  date: number;
  pain: number;
  fullDate: string;
}

function ReportControls({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
  onBack,
  onPrint,
  onPreset,
}: {
  startDate: string;
  endDate: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
  onBack: () => void;
  onPrint: () => void;
  onPreset: (type: ReportPreset) => void;
}) {
  return (
    <div className="rp-controls screen-only">
      <div className="rp-controls-header">
        <h1 className="rp-title">Generate Report</h1>
        <button className="btn-secondary rp-back-btn" onClick={onBack}>
          ← Calendar
        </button>
      </div>

      <div className="rp-presets">
        {([
          ['thisMonth', 'This Month'],
          ['lastMonth', 'Last Month'],
          ['last30', 'Last 30d'],
          ['last3m', 'Last 3M'],
          ['last6m', 'Last 6M'],
          ['allYear', 'Full Year'],
        ] as const).map(([type, label]) => (
          <button key={type} className="btn-secondary rp-preset-btn" onClick={() => onPreset(type)}>
            {label}
          </button>
        ))}
      </div>

      <div className="rp-date-row">
        <div className="rp-date-field">
          <label htmlFor="report-start-date">From</label>
          <input id="report-start-date" type="date" value={startDate} onChange={(e) => onStartDateChange(e.target.value)} className="rp-date-input" />
        </div>
        <div className="rp-date-field">
          <label htmlFor="report-end-date">To</label>
          <input id="report-end-date" type="date" value={endDate} onChange={(e) => onEndDateChange(e.target.value)} className="rp-date-input" />
        </div>
        <button className="btn-primary rp-print-btn" onClick={onPrint}>
          🖨️ Print
        </button>
      </div>
    </div>
  );
}

function ReportPatientSummary({
  profile,
  diagnoses,
}: {
  profile: PatientProfile;
  diagnoses: Diagnosis[];
}) {
  return (
    <section className="rp-card rp-patient-summary" aria-label="Patient information">
      <h3 className="rp-card-title">Patient Information</h3>
      <dl className="rp-patient-grid">
        <div className="rp-patient-field">
          <dt>Date of birth</dt>
          <dd>{profile.date_of_birth ? formatDate(profile.date_of_birth) : "Not provided"}</dd>
        </div>
        <div className="rp-patient-field">
          <dt>Age</dt>
          <dd>
            {profile.date_of_birth
              ? getAgeFromDateOfBirth(profile.date_of_birth) ?? "Not available"
              : "Not available"}
          </dd>
        </div>
        <div className="rp-patient-field">
          <dt>Gender</dt>
          <dd>{profile.gender_identity ? formatGenderIdentity(profile.gender_identity) : "Not provided"}</dd>
        </div>
        <div className="rp-patient-field rp-patient-field--wide">
          <dt>Allergies</dt>
          <dd>{profile.allergies?.trim() || "None reported"}</dd>
        </div>
        <div className="rp-patient-field rp-patient-field--wide">
          <dt>Diagnoses</dt>
          <dd>
            {diagnoses.length > 0
              ? diagnoses
                  .map((diagnosis) =>
                    diagnosis.diagnosed_at
                      ? `${diagnosis.name} (diagnosed ${formatDate(diagnosis.diagnosed_at)})`
                      : diagnosis.name
                  )
                  .join(", ")
              : "None recorded"}
          </dd>
        </div>
      </dl>
    </section>
  );
}

function ReportPainChart({
  chartData,
  chartWidth,
  chartHeight,
  chartWrapRef,
  xInterval,
}: {
  chartData: ReportChartEntry[];
  chartWidth: number;
  chartHeight: number;
  chartWrapRef: (element: HTMLDivElement | null) => void;
  xInterval: number;
}) {
  return (
    <div className="rp-card rp-chart-card">
      <h3 className="rp-card-title">Pain Trends</h3>
      {chartData.length === 0 ? (
        <div className="rp-empty">No data for this period</div>
      ) : (
        <div className="rp-chart-wrap" ref={chartWrapRef}>
          {chartWidth > 0 && (
            <LineChart
              data={chartData}
              width={chartWidth}
              height={chartHeight}
              margin={{ top: 4, right: 8, bottom: 4, left: -10 }}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e0e8e0" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: 9, fontFamily: 'inherit' }}
                interval={xInterval}
              />
              <YAxis
                domain={[0, 10]}
                tick={{ fontSize: 9, fontFamily: 'inherit' }}
                width={28}
                ticks={[0, 2, 4, 6, 8, 10]}
              />
              <Tooltip
                contentStyle={{ fontSize: '0.7rem', padding: '4px 8px', fontFamily: 'inherit' }}
                formatter={(val) => [`${val}`, 'Pain']}
                labelFormatter={(d) => `Day ${d}`}
              />
              <Line
                type="monotone"
                dataKey="pain"
                stroke="#2d5a4d"
                strokeWidth={2}
                dot={chartData.length > 60 ? false : { r: 2, fill: '#2d5a4d' }}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          )}
        </div>
      )}
    </div>
  );
}

function ReportCalendar({
  calendarGrid,
  getPainForDate,
}: {
  calendarGrid: Date[];
  getPainForDate: (date: Date) => number | undefined;
}) {
  return (
    <div className="rp-card rp-calendar-card">
      <h3 className="rp-card-title">Calendar Overview</h3>
      <div className="rp-cal-grid">
        {calendarGrid.map((date) => {
          const pain = getPainForDate(date);
          return (
            <div key={date.getTime()} className={`rp-cal-day ${pain === undefined ? 'rp-cal-empty' : ''}`}>
              {pain !== undefined && (
                <div className={`calendar-pain-level pain-level-${pain}`}>
                  {pain}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ReportDetailedLogs({
  entries,
  medications,
}: {
  entries: PainEntry[];
  medications: Medication[];
}) {
  return (
    <div className="rp-logs">
      <div className="rp-card">
        <h3 className="rp-card-title">Detailed Log</h3>
        {entries.length === 0 ? (
          <p className="rp-empty">No entries found.</p>
        ) : (
          <div className="rp-log-list">
            {entries.map((entry) => {
              const entryDate = new Date(entry.pain_date);
              const nextDay = new Date(entryDate);
              nextDay.setDate(nextDay.getDate() + 1);
              const activeMeds = medications.filter((med) => {
                const created = med.created_at ? new Date(med.created_at) : new Date(0);
                if (created >= nextDay) return false;
                if (med.archived_at && new Date(med.archived_at) < nextDay) return false;
                return true;
              });

              return (
                <div key={entry.pain_date} className="rp-log-row" style={{
                  display: 'grid',
                  gridTemplateColumns: 'auto 1fr',
                  gap: '32px',
                  alignItems: 'start',
                  padding: '8px 0',
                  borderBottom: '1px solid #eee'
                }}>
                  <span className="rp-log-date" style={{ fontSize: '0.9rem', color: '#555', whiteSpace: 'nowrap' }}>
                    {formatDate(entry.pain_date)}
                  </span>
                  <div className="rp-log-content">
                    {activeMeds.length > 0 && (
                      <div className="rp-log-meds" style={{ fontSize: '0.85rem', color: '#555', marginBottom: '4px', fontWeight: 500 }}>
                        💊 {activeMeds.map((med) => med.name + (med.dosage ? ` (${med.dosage})` : '')).join(', ')}
                      </div>
                    )}
                    <div className="rp-log-text" style={{ fontSize: '0.95rem', color: '#333' }}>
                      {entry.notes ? (
                        entry.notes
                      ) : (
                        !activeMeds.length && <span style={{ color: '#aaa', fontStyle: 'italic', fontSize: '0.85rem' }}>No notes or meds</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function PrintableReport({
  startDate,
  endDate,
  loading,
  reportError,
  profile,
  diagnoses,
  stats,
  chartData,
  chartWidth,
  chartHeight,
  chartWrapRef,
  xInterval,
  calendarGrid,
  getPainForDate,
  entries,
  medications,
}: {
  startDate: string;
  endDate: string;
  loading: boolean;
  reportError: string | null;
  profile: PatientProfile | null;
  diagnoses: Diagnosis[];
  stats: ReportStats;
  chartData: ReportChartEntry[];
  chartWidth: number;
  chartHeight: number;
  chartWrapRef: (element: HTMLDivElement | null) => void;
  xInterval: number;
  calendarGrid: Date[];
  getPainForDate: (date: Date) => number | undefined;
  entries: PainEntry[];
  medications: Medication[];
}) {
  return (
    <div className="rp-report" id="printable-area">
      <div className="rp-report-header">
        <h2 className="rp-report-title">Frogsy Pain Report</h2>
        <p className="rp-report-dates">
          {startDate && endDate
            ? `${formatDate(startDate)} — ${formatDate(endDate)}`
            : ''}
        </p>
      </div>

      {loading ? (
        <div className="rp-loading">Generating report…</div>
      ) : reportError ? (
        <div className="rp-empty" role="alert">{reportError}</div>
      ) : (
        <>
          {profile && <ReportPatientSummary profile={profile} diagnoses={diagnoses} />}

          <div className="rp-stats-row">
            <div className="rp-stat">
              <div className="rp-stat-label">Average Pain</div>
              <div className="rp-stat-value">{stats.avg}</div>
            </div>
            <div className="rp-stat">
              <div className="rp-stat-label">Pain-Free Days</div>
              <div className="rp-stat-value">{stats.painFree}</div>
            </div>
            <div className="rp-stat">
              <div className="rp-stat-label">Entries Logged</div>
              <div className="rp-stat-value">{stats.days}</div>
            </div>
          </div>

          <div className="rp-visuals">
            <ReportPainChart
              chartData={chartData}
              chartWidth={chartWidth}
              chartHeight={chartHeight}
              chartWrapRef={chartWrapRef}
              xInterval={xInterval}
            />
            <ReportCalendar calendarGrid={calendarGrid} getPainForDate={getPainForDate} />
          </div>

          <ReportDetailedLogs entries={entries} medications={medications} />
        </>
      )}
    </div>
  );
}

function getPresetDates(type: ReportPreset, now: Date): { start: Date; end: Date } {
  let start: Date;
  let end: Date;
  if (type === 'thisMonth') {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
    end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  } else if (type === 'lastMonth') {
    start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    end = new Date(now.getFullYear(), now.getMonth(), 0);
  } else if (type === 'last30') {
    end = now;
    start = new Date();
    start.setDate(now.getDate() - 30);
  } else if (type === 'last3m') {
    end = now;
    start = new Date();
    start.setMonth(now.getMonth() - 3);
  } else if (type === 'last6m') {
    end = now;
    start = new Date();
    start.setMonth(now.getMonth() - 6);
  } else {
    start = new Date(now.getFullYear(), 0, 1);
    end = new Date(now.getFullYear(), 11, 31);
  }
  return { start, end };
}

export default function ReportPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [entries, setEntries] = useState<PainEntry[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [profile, setProfile] = useState<PatientProfile | null>(null);
  const [diagnoses, setDiagnoses] = useState<Diagnosis[]>([]);
  const [reportError, setReportError] = useState<string | null>(null);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  // Callback ref for chart sizing — updates when element mounts/unmounts
  const [chartWidth, setChartWidth] = useState(0);
  const [chartHeight, setChartHeight] = useState(200);
  const elRef = useRef<HTMLDivElement | null>(null); // tracks the actual DOM el

  const chartWrapRef = useCallback((el: HTMLDivElement | null) => {
    elRef.current = el;
  }, []);

  useEffect(() => {
    const el = elRef.current;
    if (!el) return;

    const update = () => {
      setChartWidth(el.clientWidth || 0);
      setChartHeight(el.clientHeight || 200);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Before printing: set chart to A4 usable width so SVG renders correctly.
  useEffect(() => {
    const PRINT_WIDTH = 672;
    const PRINT_HEIGHT = 260;
    const onBefore = () => {
      setChartWidth(PRINT_WIDTH);
      setChartHeight(PRINT_HEIGHT);
    };
    const onAfter = () => {
      const el = elRef.current;
      if (el) {
        setChartWidth(el.clientWidth || 0);
        setChartHeight(el.clientHeight || 200);
      }
    };
    window.addEventListener('beforeprint', onBefore);
    window.addEventListener('afterprint', onAfter);
    return () => {
      window.removeEventListener('beforeprint', onBefore);
      window.removeEventListener('afterprint', onAfter);
    };
  }, []);

  useEffect(() => {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    setStartDate(firstDay.toISOString().split("T")[0]);
    setEndDate(lastDay.toISOString().split("T")[0]);
  }, []);

  useEffect(() => {
    let active = true;
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active) return;
      if (!user) { router.push("/login"); return; }
      setUserId(user.id);
    };
    void getUser();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (!userId || !startDate || !endDate) return;
    let active = true;
    const fetchData = async () => {
      setLoading(true);
      setReportError(null);

      try {
        const [painResult, medicationResult, profileResult, diagnosisResult] =
          await Promise.all([
            supabase
              .from("pain_entries")
              .select("pain_date, pain_level, notes")
              .eq("user_id", userId)
              .gte("pain_date", startDate)
              .lte("pain_date", endDate)
              .order("pain_date", { ascending: true }),
            supabase
              .from("medications")
              .select("id, name, dosage, created_at, archived_at")
              .eq("user_id", userId)
              .order("name"),
            supabase
              .from("profiles")
              .select("date_of_birth, gender_identity, allergies")
              .eq("user_id", userId)
              .maybeSingle(),
            supabase
              .from("diagnoses")
              .select("name, diagnosed_at")
              .eq("user_id", userId)
              .order("created_at", { ascending: false }),
          ]);

        if (!active) return;
        const queryError =
          painResult.error ??
          medicationResult.error ??
          profileResult.error ??
          diagnosisResult.error;
        if (queryError) throw queryError;
        if (!profileResult.data) throw new Error("Patient profile was not found.");

        setEntries((painResult.data ?? []) as PainEntry[]);
        setMedications((medicationResult.data ?? []) as Medication[]);
        setProfile(profileResult.data as PatientProfile);
        setDiagnoses((diagnosisResult.data ?? []) as Diagnosis[]);
      } catch (error) {
        if (active) {
          console.error("Report data could not be loaded:", error);
          setReportError("Unable to load report data. Please try again.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void fetchData();
    return () => {
      active = false;
    };
  }, [userId, startDate, endDate]);

  const stats = useMemo<ReportStats>(() => {
    const total = entries.length;
    if (total === 0) return { avg: "—", painFree: 0, highPain: 0, days: 0 };
    const sum = entries.reduce((acc, curr) => acc + curr.pain_level, 0);
    return {
      avg: (sum / total).toFixed(1),
      painFree: entries.filter(e => e.pain_level === 0).length,
      highPain: entries.filter(e => e.pain_level >= 7).length,
      days: total
    };
  }, [entries]);

  const chartData = useMemo(() =>
    entries.map(e => ({
      date: new Date(e.pain_date + "T12:00:00").getDate(),
      pain: e.pain_level,
      fullDate: e.pain_date,
    })), [entries]);

  const calendarGrid = useMemo(() => {
    if (!startDate) return [];
    const start = new Date(startDate + "T12:00:00");
    const end = new Date(endDate + "T12:00:00");
    const days: Date[] = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      days.push(new Date(d));
    }
    return days;
  }, [startDate, endDate]);

  const setPreset = (type: ReportPreset) => {
    const now = new Date();
    const { start, end } = getPresetDates(type, now);
    setStartDate(start.toISOString().split("T")[0]);
    setEndDate(end.toISOString().split("T")[0]);
  };

  const getPainForDate = (date: Date) => {
    const str = date.toISOString().split("T")[0];
    return entries.find(e => e.pain_date === str)?.pain_level;
  };

  // Dynamic X-axis interval based on data length
  const xInterval = chartData.length > 90 ? 14
    : chartData.length > 60 ? 9
    : chartData.length > 30 ? 4
    : chartData.length > 14 ? 2 : 0;



  return (
    <div className="rp-page">

      <ReportControls
        startDate={startDate}
        endDate={endDate}
        onStartDateChange={setStartDate}
        onEndDateChange={setEndDate}
        onBack={() => router.push('/calendar')}
        onPrint={() => window.print()}
        onPreset={setPreset}
      />

      <PrintableReport
        startDate={startDate}
        endDate={endDate}
        loading={loading}
        reportError={reportError}
        profile={profile}
        diagnoses={diagnoses}
        stats={stats}
        chartData={chartData}
        chartWidth={chartWidth}
        chartHeight={chartHeight}
        chartWrapRef={chartWrapRef}
        xInterval={xInterval}
        calendarGrid={calendarGrid}
        getPainForDate={getPainForDate}
        entries={entries}
        medications={medications}
      />
    </div>
  );
}
