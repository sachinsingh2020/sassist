"use client";

import { useState } from "react";
import {
  ListOrdered,
  Plus,
  Edit2,
  Trash2,
  CheckCircle2,
  XCircle,
  Tag,
  Building,
  Shield,
  Layers,
  MapPin,
  RefreshCw,
} from "lucide-react";
import {
  createPicklistOption,
  updatePicklistOption,
  deletePicklistOption,
} from "@/actions/picklists";
import ExportButton from "@/components/ExportButton";
import RefreshButton from "@/components/RefreshButton";

interface PicklistClientProps {
  initialOptions: any[];
}

export default function PicklistClient({ initialOptions }: PicklistClientProps) {
  const [options, setOptions] = useState<any[]>(initialOptions);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOption, setEditingOption] = useState<any | null>(null);

  const [form, setForm] = useState({
    category: "DESIGNATION",
    label: "",
    value: "",
    description: "",
    sortOrder: 1,
    isDefault: false,
    isActive: true,
  });

  const categories = [
    { id: "ALL", label: "All Categories", icon: Layers },
    { id: "DESIGNATION", label: "Designations", icon: Shield },
    { id: "DEPARTMENT", label: "Departments", icon: Building },
    { id: "OUTLET_TYPE", label: "Outlet Types", icon: Tag },
    { id: "TERRITORY_ZONE", label: "Territory Zones", icon: MapPin },
  ];

  const filteredOptions = options.filter((opt) => {
    if (selectedCategory !== "ALL" && opt.category !== selectedCategory) return false;
    return true;
  });

  const handleOpenCreate = () => {
    setEditingOption(null);
    setForm({
      category: selectedCategory === "ALL" ? "DESIGNATION" : selectedCategory,
      label: "",
      value: "",
      description: "",
      sortOrder: options.length + 1,
      isDefault: false,
      isActive: true,
    });
    setModalOpen(true);
  };

  const handleOpenEdit = (opt: any) => {
    setEditingOption(opt);
    setForm({
      category: opt.category,
      label: opt.label,
      value: opt.value,
      description: opt.description || "",
      sortOrder: opt.sortOrder || 1,
      isDefault: opt.isDefault || false,
      isActive: opt.isActive,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.label.trim()) return;

    try {
      if (editingOption) {
        const res = await updatePicklistOption(editingOption.id, form);
        if (res.success) {
          setOptions((prev) =>
            prev.map((o) => (o.id === editingOption.id ? res.option : o))
          );
        }
      } else {
        const res = await createPicklistOption(form);
        if (res.success) {
          setOptions((prev) => [...prev, res.option]);
        }
      }
      setModalOpen(false);
    } catch (err: any) {
      alert("Error saving option: " + err.message);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this option from the picklist?")) return;
    try {
      const res = await deletePicklistOption(id);
      if (res.success) {
        setOptions((prev) => prev.filter((o) => o.id !== id));
      }
    } catch (err: any) {
      alert("Error deleting option: " + err.message);
    }
  };

  const handleToggleActive = async (opt: any) => {
    try {
      const res = await updatePicklistOption(opt.id, { isActive: !opt.isActive });
      if (res.success) {
        setOptions((prev) =>
          prev.map((o) => (o.id === opt.id ? res.option : o))
        );
      }
    } catch (err: any) {
      alert("Error updating status: " + err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2.5">
            <ListOrdered className="h-6 w-6 text-indigo-600 dark:text-indigo-400" />
            Picklist Dropdown Masters (Designations, Departments & Fields)
          </h1>
          <p className="text-slate-500 dark:text-slate-400 text-xs sm:text-sm mt-1">
            Customize system dropdown values across Employee Master, Profile forms, Outlets, and Regional hierarchy.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <RefreshButton label="Refresh" />
          <ExportButton data={options} filename="picklist_options.csv" label="Export Picklists" />
          <button
            onClick={handleOpenCreate}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white transition shadow-md shadow-indigo-600/30"
          >
            <Plus className="h-4 w-4" /> Add Option
          </button>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2">
        {categories.map((cat) => {
          const Icon = cat.icon;
          const isSelected = selectedCategory === cat.id;
          const count =
            cat.id === "ALL"
              ? options.length
              : options.filter((o) => o.category === cat.id).length;

          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap border ${
                isSelected
                  ? "bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-600/30"
                  : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{cat.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                  isSelected ? "bg-white/20 text-white" : "bg-slate-100 dark:bg-slate-800 text-slate-500"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Options Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800 text-[11px]">
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Label (Displayed in Dropdowns)</th>
                <th className="py-3 px-4">Internal Value</th>
                <th className="py-3 px-4">Sort Order</th>
                <th className="py-3 px-4">Default</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-slate-700 dark:text-slate-300">
              {filteredOptions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No options found in this category. Click "Add Option" to create one.
                  </td>
                </tr>
              ) : (
                filteredOptions.map((opt) => (
                  <tr key={opt.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition">
                    <td className="py-3 px-4">
                      <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                        {opt.category}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100 text-sm">
                      {opt.label}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-500 text-xs">
                      {opt.value}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-600 dark:text-slate-400">
                      {opt.sortOrder}
                    </td>
                    <td className="py-3 px-4">
                      {opt.isDefault ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          Default
                        </span>
                      ) : (
                        <span className="text-slate-400">-</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        onClick={() => handleToggleActive(opt)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold transition ${
                          opt.isActive
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 hover:bg-emerald-200"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 hover:bg-slate-200"
                        }`}
                        title="Click to toggle Active / Inactive"
                      >
                        {opt.isActive ? (
                          <>
                            <CheckCircle2 className="h-3 w-3 text-emerald-500" /> Active
                          </>
                        ) : (
                          <>
                            <XCircle className="h-3 w-3 text-slate-400" /> Inactive
                          </>
                        )}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(opt)}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          title="Edit"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDelete(opt.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Add / Edit Picklist Option */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-bold text-base text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <ListOrdered className="h-4 w-4 text-indigo-600" />
                {editingOption ? "Edit Picklist Option" : "Add New Picklist Option"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Category *
                </label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                >
                  <option value="DESIGNATION">DESIGNATION (Employee Titles)</option>
                  <option value="DEPARTMENT">DEPARTMENT (Organizational Units)</option>
                  <option value="OUTLET_TYPE">OUTLET_TYPE (Retail Outlets)</option>
                  <option value="TERRITORY_ZONE">TERRITORY_ZONE (Geographical Zones)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Option Label *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Senior Area Sales Manager"
                  value={form.label}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      label: e.target.value,
                      value: form.value || e.target.value,
                    })
                  }
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                  Internal Value (Code)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Senior Area Sales Manager"
                  value={form.value}
                  onChange={(e) => setForm({ ...form, value: e.target.value })}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 dark:text-slate-300 font-semibold mb-1">
                    Sort Order
                  </label>
                  <input
                    type="number"
                    value={form.sortOrder}
                    onChange={(e) => setForm({ ...form, sortOrder: Number(e.target.value) })}
                    className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg p-2 text-slate-900 dark:text-slate-100 outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex flex-col justify-end">
                  <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300 font-semibold p-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.isDefault}
                      onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
                      className="rounded text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                    />
                    <span>Set as Default</span>
                  </label>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs"
                >
                  Save Option
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
