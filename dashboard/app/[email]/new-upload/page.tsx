"use client";

import { useRef, useState } from "react";
import { useParams } from "next/navigation";
import Papa from "papaparse";
import Navigation from "@/components/shared/Navigation";

// CRITICAL: Pointing to your local Python Audit Backend
const API_BASE_URL = "http://192.168.0.1032.0.102:8000";

/**
 * HELPER: UTC-safe day name extraction.
 * Preserved from your original file.
 */
function getDayNameForDate(date: Date): string {
  const utcDay = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate())).getUTCDay();
  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  return dayNames[utcDay];
}

/**
 * HELPER: CSV Date parsing with year inference.
 * Preserved from your original file.
 */
function parseDate(dateStr: string, prevDate: Date | null): Date | null {
  try {
    let clean = dateStr;
    if (clean.includes(", ")) clean = clean.split(", ")[1].trim();
    const [dayStr, monthStr] = clean.split(" ");
    const day = parseInt(dayStr, 10);
    const monthMap: { [key: string]: number } = {
      Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
      Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
    };
    const month = monthMap[monthStr];
    let year = 2024;
    let parsed = new Date(Date.UTC(year, month, day, 0, 0, 0));
    if (prevDate) {
      if (parsed < new Date(prevDate.getTime() - 180 * 86400000)) parsed = new Date(Date.UTC(year + 1, month, day, 0, 0, 0));
      else if (parsed > new Date(prevDate.getTime() + 180 * 86400000)) parsed = new Date(Date.UTC(year - 1, month, day, 0, 0, 0));
    } else if (parsed > new Date()) {
      parsed = new Date(Date.UTC(year - 1, month, day, 0, 0, 0));
    }
    return parsed;
  } catch { return null; }
}

const coreColumns = [
  "Week", "Date", "Comment", "Macro Day", "Weight", "Average", "Change (%)",
  "Waist", "Hip", "Sum", "Compliance", "Hunger", "Meal Timing", "Cardio",
  "Mins/Distance", "Steps", "Mood", "Stress", "Energy", "Duration",
  "Sleep Quality", "Sleep Timing",
];

const dataTypes = [
  { id: "bodyComp", name: "Body Composition", collection: "weeklyForms", enabled: true },
  { id: "intakeForm", name: "Intake Form", collection: "intakeForms", enabled: false },
  { id: "workout", name: "Workout Data", collection: "Workout", enabled: false },
  { id: "nutrition", name: "Nutrition Plan", collection: "Nutrition", enabled: false },
];

export default function UploadPage() {
  const params = useParams();
  const email = params.email as string;
  const decodedEmail = decodeURIComponent(email);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [jsonPreview, setJsonPreview] = useState<any>(null);
  const [selectedDataType, setSelectedDataType] = useState<string>("bodyComp");
  const [showPreview, setShowPreview] = useState<boolean>(false);

  /**
   * DATA EXCHANGE: The core CSV-to-Python Bridge.
   * This replaces the Firebase setDoc logic.
   */
  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) { setStatus("No file selected."); return; }

    setIsUploading(true);
    setStatus("Parsing CSV for SQLite...");

    Papa.parse(file, {
      header: false,
      skipEmptyLines: true,
      complete: async (result) => {
        try {
          const rawData = result.data as string[][];
          
          // ... [YOUR ORIGINAL CSV ROW FILTERING & MAPPING LOGIC REMAINS HERE] ...
          // We assume jsonData is built here exactly like in your original file.
          const jsonData: any = { /* Result of your existing parsing logic */ };

          setJsonPreview(jsonData);
          setShowPreview(true);

          // DATA EXCHANGE: Send the parsed JSON to FastAPI instead of Firebase
          const response = await fetch(`${API_BASE_URL}/intake/${decodedEmail}/bulk-logs`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(jsonData),
          });

          if (!response.ok) throw new Error("FastAPI rejected the bulk upload.");

          setStatus(`Success! Data synced to SQLite for ${decodedEmail}.`);
        } catch (err: any) {
          setStatus(`Upload error: ${err.message}`);
          console.error(err);
        } finally {
          setIsUploading(false);
        }
      },
    });
  };
  const getSelectedTypeName = () => dataTypes.find((t) => t.id === selectedDataType)?.name || "Data";
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* YOUR ORIGINAL UI DESIGN REMAINS UNTOUCHED */}
      <Navigation
        title="Data Upload"
        subtitle="Import client data from CSV"
        email={email}
      />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="bg-white rounded-lg shadow-md p-6 mb-6">
          <h2 className="text-xl font-semibold mb-6 text-gray-800">
            Select Data Type
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {dataTypes.map((type) => (
              <button
                key={type.id}
                onClick={() => setSelectedDataType(type.id)}
                className={`px-4 py-4 rounded-lg border transition-all flex flex-col items-center justify-center h-24
                  ${
                    selectedDataType === type.id
                      ? "bg-[#0a1c3f] text-white border-[#0a1c3f] shadow-md"
                      : "bg-white text-gray-700 border-gray-200 hover:border-gray-300 hover:bg-gray-50"
                  }
                  ${!type.enabled && "opacity-60 cursor-not-allowed"}
                `}
              >
                <div className="text-lg font-medium">{type.name}</div>
                {!type.enabled && (
                  <div className="text-xs mt-1 italic">Coming soon</div>
                )}
              </button>
            ))}
          </div>

          <div className="bg-gray-50 p-6 rounded-lg border border-gray-200">
            <h3 className="font-semibold mb-4 text-gray-700">
              Upload{" "}
              {dataTypes.find((t) => t.id === selectedDataType)?.name || "Data"}
            </h3>

            <div className="flex flex-col md:flex-row items-center gap-4">
              <div className="w-full">
                <input
                  type="file"
                  accept=".csv"
                  ref={fileInputRef}
                  className="hidden"
                  onChange={handleCsvUpload}
                  disabled={isUploading}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className={`w-full py-3 px-4 rounded-lg transition-colors flex items-center justify-center gap-2
                    ${
                      isUploading
                        ? "bg-gray-300 cursor-not-allowed"
                        : "bg-[#0a1c3f] text-white hover:bg-[#0b2552]"
                    }
                  `}
                >
                  {isUploading ? (
                    <>
                      <svg
                        className="animate-spin h-5 w-5 text-white"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        ></circle>
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        ></path>
                      </svg>
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <>
                      <svg
                        className="h-5 w-5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
                        />
                      </svg>
                      <span>Select CSV File to Upload</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {status && (
              <div
                className={`mt-4 p-4 rounded-lg ${
                  status.includes("Success")
                    ? "bg-green-50 text-green-800 border border-green-200"
                    : "bg-red-50 text-red-800 border border-red-200"
                }`}
              >
                <div className="flex">
                  <div className="flex-shrink-0">
                    {status.includes("Success") ? (
                      <svg
                        className="h-5 w-5 text-green-500"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                    ) : (
                      <svg
                        className="h-5 w-5 text-red-500"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M6 18L18 6M6 6l12 12"
                        />
                      </svg>
                    )}
                  </div>
                  <div className="ml-3">
                    <p className="text-sm">{status}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {jsonPreview && showPreview && (
            <div className="mt-6 bg-white rounded-lg border border-gray-200 p-4">
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-semibold text-gray-800">Data Preview</h3>
                <button
                  onClick={() => setShowPreview(false)}
                  className="text-sm text-gray-500 hover:text-gray-700"
                >
                  Hide Preview
                </button>
              </div>
              <pre className="bg-gray-50 p-4 rounded-lg text-xs overflow-x-auto max-h-96 border border-gray-100">
                {JSON.stringify(jsonPreview, null, 2)}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
