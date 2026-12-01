"use client";

import { useState, useEffect } from "react";
import { supabase } from "../supabaseClient";

interface Medication {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  created_at?: string;
  archived_at?: string | null;
}

export default function MedicationManager({ userId }: { userId: string | null }) {
  const [medications, setMedications] = useState<Medication[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Form state
  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("");
  const [frequency, setFrequency] = useState("");
  const [isAdding, setIsAdding] = useState(false);

  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDosage, setEditDosage] = useState("");
  const [editFrequency, setEditFrequency] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  useEffect(() => {
    if (!userId) return;
    let active = true;

    const fetchMedications = async () => {
      setLoading(true);
      try {
        // Fetch ONLY active medications for the manager list
        const { data, error } = await supabase
          .from("medications")
          .select("*")
          .eq("user_id", userId)
          .is("archived_at", null) // Only show non-archived
          .order("name");

        if (error) throw error;
        if (active) setMedications(data || []);
      } catch (error) {
        if (active) {
          console.error("Error fetching medications:", error);
          setError("Failed to load medications. (Ensure 'archived_at' column exists)");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchMedications();
    return () => {
      active = false;
    };
  }, [userId]);

  const handleAddMedication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId) return;
    
    setError(null);
    setIsAdding(true);

    try {
      const { data, error } = await supabase
        .from("medications")
        .insert([
          {
            user_id: userId,
            name,
            dosage,
            frequency,
            // created_at is automatic usually
          }
        ])
        .select();

      if (error) throw error;
      setMedications([...medications, ...(data || [])]);
      setName("");
      setDosage("");
      setFrequency("");
    } catch (error) {
      console.error("Error adding medication:", error);
      setError("Failed to add medication");
    } finally {
      setIsAdding(false);
    }
  };

  const startEditing = (med: Medication) => {
    setEditingId(med.id);
    setEditName(med.name);
    setEditDosage(med.dosage || "");
    setEditFrequency(med.frequency || "");
  };

  const cancelEditing = () => {
    setEditingId(null);
    setEditName("");
    setEditDosage("");
    setEditFrequency("");
  };

  const saveEdit = async (id: string) => {
    if (!editName) return;
    setIsSavingEdit(true);
    setError(null);

    try {
      const { error } = await supabase
        .from("medications")
        .update({
          name: editName,
          dosage: editDosage,
          frequency: editFrequency
        })
        .eq("id", id);

      if (error) throw error;
      setMedications(medications.map(med => 
        med.id === id 
          ? { ...med, name: editName, dosage: editDosage, frequency: editFrequency } 
          : med
      ));
      setEditingId(null);
    } catch (error) {
      console.error("Error updating medication:", error);
      setError("Failed to update medication");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteMedication = async (id: string) => {
    if (!confirm("Are you sure you want to remove this medication? It will remain in past logs.")) return;

    // Try soft delete: set archived_at to now
    const { error } = await supabase
      .from("medications")
      .update({ archived_at: new Date().toISOString() })
      .eq("id", id);

    if (error) {
      console.error("Soft delete failed (likely missing column):", error);
      // Fallback: Hard delete if column is missing
      if (confirm("History preservation requires a database update (missing 'archived_at'). Delete permanently instead?")) {
        const { error: hardError } = await supabase
          .from("medications")
          .delete()
          .eq("id", id);
          
        if (hardError) {
           setError("Failed to delete medication permanently.");
        } else {
           setMedications(medications.filter(med => med.id !== id));
        }
      }
    } else {
      // Remove from UI list
      setMedications(medications.filter(med => med.id !== id));
    }
  };

  return (
    <div className="medication-manager">
      <div className="medication-manager__heading">
        <div>
          <h2>Medications</h2>
          <p>Active medications appear in your daily logs.</p>
        </div>
        <span className="medication-count">
          {loading ? "Loading..." : `${medications.length} active`}
        </span>
      </div>

      {error && <div className="error-message mb-md" role="alert">{error}</div>}

      {loading ? (
        <p className="text-muted" aria-live="polite">Loading medications...</p>
      ) : medications.length === 0 ? (
        <div className="medication-empty-state">
          <strong>No active medications yet</strong>
          <p>Add a medication below to include it in your daily check-ins.</p>
        </div>
      ) : (
        <ul className="medication-list" aria-label="Active medications">
          {medications.map((med) => (
            <li key={med.id} className="medication-item">
              {editingId === med.id ? (
                <div className="medication-edit-form">
                  <label className="medication-edit-name">
                    <span>Medication name</span>
                    <input
                      type="text"
                      value={editName}
                      onChange={(event) => setEditName(event.target.value)}
                      required
                      placeholder="Medication name"
                    />
                  </label>
                  <div className="medication-edit-fields">
                    <label>
                      <span>Dosage</span>
                      <input
                        type="text"
                        value={editDosage}
                        onChange={(event) => setEditDosage(event.target.value)}
                        placeholder="e.g. 200 mg"
                      />
                    </label>
                    <label>
                      <span>Frequency</span>
                      <input
                        type="text"
                        value={editFrequency}
                        onChange={(event) => setEditFrequency(event.target.value)}
                        placeholder="e.g. Daily"
                      />
                    </label>
                  </div>
                  <div className="medication-item__actions">
                    <button
                      type="button"
                      onClick={() => saveEdit(med.id)}
                      disabled={isSavingEdit || !editName.trim()}
                      className="btn-primary"
                    >
                      {isSavingEdit ? "Saving..." : "Save"}
                    </button>
                    <button
                      type="button"
                      onClick={cancelEditing}
                      disabled={isSavingEdit}
                      className="btn-secondary"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="medication-item__details">
                    <strong>{med.name}</strong>
                    <div className="medication-item__meta">
                      {med.dosage && (
                        <span>
                          <small>Dose</small>
                          {med.dosage}
                        </span>
                      )}
                      {med.frequency && (
                        <span>
                          <small>Schedule</small>
                          {med.frequency}
                        </span>
                      )}
                      {!med.dosage && !med.frequency && (
                        <span className="medication-item__meta-empty">No dosage or schedule added</span>
                      )}
                    </div>
                  </div>
                  <div className="medication-item__actions">
                    <button
                      type="button"
                      onClick={() => startEditing(med)}
                      className="btn-secondary"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteMedication(med.id)}
                      className="btn-danger"
                      aria-label={`Delete ${med.name}`}
                    >
                      Delete
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleAddMedication} className="add-medication-form">
        <h3>Add medication</h3>
        <label className="medication-form-name">
          <span>Medication name</span>
          <input
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            placeholder="e.g. Ibuprofen"
          />
        </label>
        <div className="medication-form-fields">
          <label>
            <span>Dosage <em>(optional)</em></span>
            <input
              type="text"
              value={dosage}
              onChange={(event) => setDosage(event.target.value)}
              placeholder="e.g. 200 mg"
            />
          </label>
          <label>
            <span>Frequency <em>(optional)</em></span>
            <input
              type="text"
              value={frequency}
              onChange={(event) => setFrequency(event.target.value)}
              placeholder="e.g. Daily"
            />
          </label>
        </div>
        <button type="submit" disabled={isAdding || !name.trim()} className="btn-primary">
          {isAdding ? "Adding..." : "Add medication"}
        </button>
      </form>
    </div>
  );
}
