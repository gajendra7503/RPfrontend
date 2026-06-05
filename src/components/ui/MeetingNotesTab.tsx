import { useEffect, useState } from "react";
import axiosInstance from "../../api/axios";
import toast from "react-hot-toast";

interface MeetingNote {
  id: number;
  title: string;
  meetingDate: string;
  notes: string;
  createdAt: string;
}

interface MeetingNotesTabProps {
  clientId: number;
}

const today = () => new Date().toISOString().split("T")[0];

const fmtDate = (dateStr: string) => {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const MeetingNotesTab = ({ clientId }: MeetingNotesTabProps) => {
  const [notes, setNotes] = useState<MeetingNote[]>([]);
  const [loading, setLoading] = useState(true);

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDate, setFormDate] = useState(today());
  const [formNotes, setFormNotes] = useState("");
  const [saving, setSaving] = useState(false);

  // Delete confirm
  const [deleteId, setDeleteId] = useState<number | null>(null);

  const fetchNotes = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get(`/clients/${clientId}/notes`);
      const data: MeetingNote[] = res.data.data ?? res.data;
      // Sort newest first
      data.sort((a, b) => new Date(b.meetingDate).getTime() - new Date(a.meetingDate).getTime());
      setNotes(data);
    } catch {
      toast.error("Failed to load meeting notes");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchNotes(); }, [clientId]);

  const resetForm = () => {
    setEditId(null);
    setFormTitle("");
    setFormDate(today());
    setFormNotes("");
    setShowForm(false);
  };

  const handleEdit = (note: MeetingNote) => {
    setEditId(note.id);
    setFormTitle(note.title);
    setFormDate(note.meetingDate.split("T")[0]);
    setFormNotes(note.notes);
    setShowForm(true);
  };

  const handleSubmit = async () => {
    if (!formTitle.trim()) { toast.error("Title is required"); return; }
    if (!formDate) { toast.error("Meeting date is required"); return; }
    if (!formNotes.trim()) { toast.error("Notes cannot be empty"); return; }
    try {
      setSaving(true);
      const payload = { title: formTitle, meetingDate: formDate, notes: formNotes };
      if (editId) {
        await axiosInstance.put(`/clients/${clientId}/notes/${editId}`, payload);
        toast.success("Note updated");
      } else {
        await axiosInstance.post(`/clients/${clientId}/notes`, payload);
        toast.success("Note added");
      }
      resetForm();
      fetchNotes();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to save note");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await axiosInstance.delete(`/clients/${clientId}/notes/${id}`);
      setNotes(prev => prev.filter(n => n.id !== id));
      setDeleteId(null);
      toast.success("Note deleted");
    } catch {
      toast.error("Failed to delete note");
    }
  };

  return (
    <div className="space-y-4">

      {/* Add Note Button */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-gray-800">Meeting Notes</h2>
        {!showForm && (
          <button
            onClick={() => { resetForm(); setShowForm(true); }}
            className="text-sm bg-primary text-white px-4 py-2 rounded-lg hover:opacity-90 transition"
          >
            + Add Note
          </button>
        )}
      </div>

      {/* Inline Form */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
          <h3 className="text-sm font-semibold text-gray-700">{editId ? "Edit Note" : "New Meeting Note"}</h3>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-600">Title *</label>
            <input
              type="text"
              value={formTitle}
              onChange={e => setFormTitle(e.target.value)}
              placeholder="e.g. Annual Review Q1 2026"
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 outline-none focus:border-primary"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-600">Meeting Date *</label>
            <input
              type="date"
              value={formDate}
              onChange={e => setFormDate(e.target.value)}
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 outline-none focus:border-primary"
            />
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-gray-600">Notes *</label>
            <textarea
              value={formNotes}
              onChange={e => setFormNotes(e.target.value)}
              rows={4}
              placeholder="Write meeting notes here..."
              className="border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-800 outline-none focus:border-primary resize-none"
            />
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleSubmit}
              disabled={saving}
              className="bg-primary text-white text-sm px-4 py-2 rounded-lg hover:opacity-90 disabled:opacity-60"
            >
              {saving ? "Saving..." : editId ? "Update Note" : "Save Note"}
            </button>
            <button
              onClick={resetForm}
              className="border border-gray-200 text-gray-600 text-sm px-4 py-2 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Notes Timeline */}
      {loading ? (
        <div className="text-center py-10 text-gray-400 text-sm">Loading notes...</div>
      ) : notes.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center">
          <div className="text-4xl mb-3">📝</div>
          <p className="text-sm text-gray-400">No meeting notes yet. Add your first note above.</p>
        </div>
      ) : (
        <div className="relative">
          {/* Vertical line */}
          <div className="absolute left-5 top-0 bottom-0 w-px bg-gray-100" />

          <div className="space-y-4">
            {notes.map(note => (
              <div key={note.id} className="relative flex gap-4">
                {/* Timeline dot */}
                <div className="flex-shrink-0 w-10 flex items-start justify-center pt-4">
                  <div className="w-3 h-3 rounded-full bg-primary border-2 border-white shadow" />
                </div>

                {/* Card */}
                <div className="flex-1 bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{note.title}</p>
                      <p className="text-xs text-gray-400 mt-0.5">{fmtDate(note.meetingDate)}</p>
                    </div>

                    {deleteId === note.id ? (
                      <div className="flex items-center gap-2 flex-shrink-0">
                        <span className="text-xs text-gray-500">Delete?</span>
                        <button
                          onClick={() => handleDelete(note.id)}
                          className="text-xs bg-red-500 text-white px-2 py-1 rounded"
                        >
                          Confirm
                        </button>
                        <button
                          onClick={() => setDeleteId(null)}
                          className="text-xs border border-gray-200 px-2 py-1 rounded text-gray-600"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-1.5 flex-shrink-0">
                        <button
                          onClick={() => handleEdit(note)}
                          className="text-xs border border-gray-200 text-gray-600 px-2.5 py-1 rounded-lg hover:bg-gray-50"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => setDeleteId(note.id)}
                          className="text-xs border border-red-200 text-red-500 px-2.5 py-1 rounded-lg hover:bg-red-50"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>

                  <p className="text-sm text-gray-700 whitespace-pre-line leading-relaxed mt-2">{note.notes}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default MeetingNotesTab;
