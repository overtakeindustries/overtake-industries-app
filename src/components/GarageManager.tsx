"use client";

import { useState } from "react";
import { PhotoPicker } from "./PhotoPicker";
import { imagePath } from "@/lib/image-path";
import type { GarageVehicle } from "@/lib/types";

const emptyForm = {
  year: "",
  make: "",
  model: "",
  trim: "",
  horsepower: "",
  specs: "",
  modifications: "",
};

export function GarageManager({ initialVehicles }: { initialVehicles: GarageVehicle[] }) {
  const [vehicles, setVehicles] = useState(initialVehicles);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function saveVehicle(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await fetch(editingId ? `/api/garage/${editingId}` : "/api/garage", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = (await response.json()) as { vehicles?: GarageVehicle[]; error?: string };
      if (!response.ok) throw new Error(data.error || "Could not save that vehicle.");
      setVehicles(data.vehicles ?? []);
      setForm(emptyForm);
      setEditingId(null);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save that vehicle.");
    } finally {
      setPending(false);
    }
  }

  async function removeVehicle(id: number) {
    const response = await fetch(`/api/garage/${id}`, { method: "DELETE" });
    const data = (await response.json()) as { vehicles?: GarageVehicle[]; error?: string };
    if (!response.ok) {
      setError(data.error || "Could not delete that vehicle.");
      return;
    }
    setVehicles(data.vehicles ?? []);
  }

  return (
    <div className="mt-4 space-y-6">
      {vehicles.length === 0 ? (
        <p className="text-sm text-white/65">No vehicles in My Garage yet. Add your car with real photos and specs.</p>
      ) : (
        <ul className="space-y-4">
          {vehicles.map((vehicle) => (
            <li key={vehicle.id} className="border border-white/10 bg-[#121212] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-xl font-extrabold">
                    {[vehicle.year, vehicle.make, vehicle.model, vehicle.trim].filter(Boolean).join(" ")}
                  </h3>
                  {vehicle.horsepower != null ? <p className="text-sm text-white/65">{vehicle.horsepower} hp</p> : null}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => {
                      setEditingId(vehicle.id);
                      setForm({
                        year: vehicle.year?.toString() ?? "",
                        make: vehicle.make,
                        model: vehicle.model,
                        trim: vehicle.trim ?? "",
                        horsepower: vehicle.horsepower?.toString() ?? "",
                        specs: vehicle.specs ?? "",
                        modifications: vehicle.modifications ?? "",
                      });
                    }}
                  >
                    Edit
                  </button>
                  <button type="button" className="btn btn-danger" onClick={() => removeVehicle(vehicle.id)}>
                    Delete
                  </button>
                </div>
              </div>
              {vehicle.specs ? <p className="mt-3 text-sm text-white/75">{vehicle.specs}</p> : null}
              {vehicle.modifications ? <p className="mt-2 text-sm text-white/75">{vehicle.modifications}</p> : null}
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {vehicle.photoIds.map((id) => (
                  <div key={id} className="relative">
                    <img src={imagePath(id) ?? ""} alt="" className="aspect-square w-full object-cover" />
                    <button
                      type="button"
                      className="absolute right-1 top-1 bg-black/70 px-2 py-1 text-xs font-bold"
                      onClick={async () => {
                        const response = await fetch(`/api/garage/${vehicle.id}/photos?imageId=${id}`, { method: "DELETE" });
                        const data = (await response.json()) as { vehicles?: GarageVehicle[] };
                        if (response.ok) setVehicles(data.vehicles ?? []);
                      }}
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
              <div className="mt-3">
                <PhotoPicker
                  label="Upload vehicle photo"
                  onPicked={async (photos) => {
                    const response = await fetch(`/api/garage/${vehicle.id}/photos`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ image: photos[0] }),
                    });
                    const data = (await response.json()) as { vehicles?: GarageVehicle[]; error?: string };
                    if (!response.ok) setError(data.error || "Could not save that photo.");
                    else setVehicles(data.vehicles ?? []);
                  }}
                />
              </div>
              <div className="mt-4">
                <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-white/45">Build progress</p>
                {vehicle.logs.length === 0 ? <p className="mt-2 text-sm text-white/60">No milestone entries yet.</p> : null}
                <ul className="mt-2 space-y-2">
                  {vehicle.logs.map((log) => (
                    <li key={log.id} className="border-t border-white/10 pt-2 text-sm">
                      <p className="font-bold">
                        {log.title} · {log.loggedAt.slice(0, 10)}
                      </p>
                      <p className="text-white/70">{log.body}</p>
                    </li>
                  ))}
                </ul>
                <form
                  className="mt-3 grid gap-2"
                  onSubmit={async (event) => {
                    event.preventDefault();
                    const formData = new FormData(event.currentTarget);
                    const response = await fetch(`/api/garage/${vehicle.id}/logs`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        title: formData.get("title"),
                        body: formData.get("body"),
                        loggedAt: formData.get("loggedAt"),
                      }),
                    });
                    const data = (await response.json()) as { vehicles?: GarageVehicle[]; error?: string };
                    if (!response.ok) setError(data.error || "Could not save that build log.");
                    else {
                      setVehicles(data.vehicles ?? []);
                      event.currentTarget.reset();
                    }
                  }}
                >
                  <input className="field" name="title" placeholder="Milestone title" required />
                  <input className="field" name="loggedAt" type="date" />
                  <textarea className="field py-3" name="body" placeholder="What changed on the build" required />
                  <button className="btn btn-ghost w-fit" type="submit">
                    Add milestone
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={saveVehicle} className="border border-white/10 bg-[#121212] p-4">
        <h3 className="text-xl font-extrabold">{editingId ? "Edit vehicle" : "Add a vehicle"}</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <input className="field" placeholder="Year" value={form.year} onChange={(event) => setForm({ ...form, year: event.target.value })} />
          <input className="field" placeholder="Make" value={form.make} onChange={(event) => setForm({ ...form, make: event.target.value })} required />
          <input className="field" placeholder="Model" value={form.model} onChange={(event) => setForm({ ...form, model: event.target.value })} required />
          <input className="field" placeholder="Trim" value={form.trim} onChange={(event) => setForm({ ...form, trim: event.target.value })} />
          <input className="field" placeholder="Horsepower" value={form.horsepower} onChange={(event) => setForm({ ...form, horsepower: event.target.value })} />
        </div>
        <textarea className="field mt-3 py-3" placeholder="Key specifications" value={form.specs} onChange={(event) => setForm({ ...form, specs: event.target.value })} />
        <textarea className="field mt-3 py-3" placeholder="Documented modifications" value={form.modifications} onChange={(event) => setForm({ ...form, modifications: event.target.value })} />
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        <div className="mt-3 flex gap-2">
          <button className="btn btn-primary" type="submit" disabled={pending}>
            {pending ? "Saving…" : editingId ? "Save vehicle" : "Add vehicle"}
          </button>
          {editingId ? (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setEditingId(null);
                setForm(emptyForm);
              }}
            >
              Cancel
            </button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
