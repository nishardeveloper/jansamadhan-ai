import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import * as api from "../api/endpoints";
import type { GrievanceCategory } from "../types";
import { Button, Card, FieldError, Label, TextArea, TextField } from "../components/ui";
import { LocationPickerMap } from "../components/LocationMap";
import { ApiError } from "../api/client";

const CATEGORY_OPTIONS: { value: GrievanceCategory; label: string }[] = [
  { value: "garbage", label: "Garbage" }, { value: "pothole", label: "Pothole" },
  { value: "drainage", label: "Drainage" }, { value: "water_supply", label: "Water supply" },
  { value: "streetlight", label: "Streetlight" }, { value: "electricity", label: "Electricity" },
  { value: "sanitation", label: "Sanitation" }, { value: "other", label: "Other" },
];

export function SubmitGrievance() {
  const navigate = useNavigate();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [phone, setPhone] = useState("");
  const [category, setCategory] = useState<GrievanceCategory | "">("");
  const [areaName, setAreaName] = useState("");
  const [addressText, setAddressText] = useState("");
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [consentLocation, setConsentLocation] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [consentImage, setConsentImage] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [locationNote, setLocationNote] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceLanguage, setVoiceLanguage] = useState<"hi-IN" | "en-IN">("hi-IN");
  const [voiceNote, setVoiceNote] = useState<string | null>(null);

  const [drafting, setDrafting] = useState(false);
  const [draftNote, setDraftNote] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [duplicates, setDuplicates] = useState<{ complaint_id: string; title: string; similarity: number }[] | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);

  function useMyLocation() {
    if (!navigator.geolocation) { setLocationNote("Location is not supported by this browser."); return; }
    setLocating(true); setLocationNote(null);
    navigator.geolocation.getCurrentPosition(
      (position) => { setLocation({ lat: position.coords.latitude, lng: position.coords.longitude }); setConsentLocation(false); setLocationNote("Location captured. Please confirm the consent checkbox before submitting."); setLocating(false); },
      () => { setLocationNote("Could not access location. Allow location permission or pin it on the map."); setLocating(false); },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  }

  function startVoiceInput() {
    type SpeechResult = { transcript: string };
    type SpeechEvent = { results: ArrayLike<ArrayLike<SpeechResult>> };
    type SpeechRecognitionLike = { lang: string; interimResults: boolean; onresult: ((event: SpeechEvent) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start: () => void; };
    const speechWindow = window as Window & { SpeechRecognition?: new () => SpeechRecognitionLike; webkitSpeechRecognition?: new () => SpeechRecognitionLike };
    const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Recognition) { setVoiceNote("Voice typing is not supported here. Try the latest Chrome or Edge browser."); return; }
    const recognition = new Recognition(); recognition.lang = voiceLanguage; recognition.interimResults = false;
    recognition.onresult = (event) => {
      const spoken = Array.from(event.results).map((result) => result[0].transcript).join(" ").trim();
      if (spoken) { setDescription((current) => current ? `${current} ${spoken}` : spoken); setTitle((current) => current || spoken.slice(0, 70)); setVoiceNote("Voice added. Review the text and tap AI assist to polish it."); }
    };
    recognition.onerror = () => { setVoiceNote("Could not capture voice. Check microphone permission and try again."); setListening(false); };
    recognition.onend = () => setListening(false);
    try { recognition.start(); setListening(true); setVoiceNote("Listening… speak clearly, then pause."); } catch { setListening(false); setVoiceNote("Microphone is busy. Please try again."); }
  }

  function handleImageChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0] ?? null;
    setImage(file);
    setImagePreview(file ? URL.createObjectURL(file) : null);
  }

  async function handleAiAssist() {
    if (description.trim().length < 3) {
      setErrors((e) => ({ ...e, description: "Describe the issue first so AI assist has something to work with." }));
      return;
    }
    setDrafting(true);
    try {
      const result = await api.draftComplaint(description);
      setDescription(result.drafted_text);
      if (!category) setCategory(result.suggested_category);
      setDraftNote(
        `${result.used_llm ? "Drafted with the configured AI model" : "Drafted with a deterministic fallback (no AI model configured)"} ` +
        `· suggested category: ${result.suggested_category.replace("_", " ")} (${result.category_source}, confidence ${(result.category_confidence * 100).toFixed(0)}%)`,
      );
    } catch {
      setDraftNote("AI assist is temporarily unavailable — you can still write and submit your complaint manually.");
    } finally {
      setDrafting(false);
    }
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (title.trim().length < 4) next.title = "Give your complaint a short, clear title.";
    if (description.trim().length < 10) next.description = "Please describe the issue in a bit more detail.";
    if (!/^[+]?[- 0-9]{7,20}$/.test(phone.trim())) next.phone = "Enter a valid phone number (7–20 digits).";
    if (location && !consentLocation) next.location = "Please confirm consent to attach this location.";
    if (image && !consentImage) next.image = "Please confirm consent to attach this photo.";
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      const result = await api.createGrievance({
        title, description, phone, category: category || undefined,
        area_name: areaName || undefined, address_text: addressText || undefined,
        latitude: location?.lat, longitude: location?.lng,
        consent_location: consentLocation, consent_image: consentImage, image,
      });
      setCreatedId(result.id);
      if (result.duplicate_candidates.length > 0) {
        setDuplicates(result.duplicate_candidates);
      } else {
        navigate(`/grievances/${result.id}`);
      }
    } catch (err) {
      if (err instanceof ApiError) setErrors({ form: typeof err.detail === "string" ? err.detail : "Could not submit your complaint." });
      else setErrors({ form: "Something went wrong. Please try again." });
    } finally {
      setSubmitting(false);
    }
  }

  // Shown after submission when possible duplicates were found — the
  // citizen explicitly decides, nothing is auto-merged.
  if (duplicates && createdId) {
    return (
      <div className="mx-auto max-w-lg">
        <h1 className="font-display text-2xl font-semibold text-ink">Similar complaints nearby</h1>
        <p className="mt-2 text-sm text-slatewick">
          Your complaint has been submitted. We also found some similar open complaints — if one of these
          is the same issue, you can mark yours as a duplicate so effort isn't duplicated. This is entirely your choice.
        </p>
        <div className="mt-4 space-y-2">
          {duplicates.map((d) => (
            <Card key={d.complaint_id} className="p-4">
              <p className="font-mono text-xs text-slatewick">{d.complaint_id}</p>
              <p className="font-medium text-ink">{d.title}</p>
              <p className="text-xs text-slatewick">Similarity: {(d.similarity * 100).toFixed(0)}%</p>
            </Card>
          ))}
        </div>
        <div className="mt-5 flex gap-3">
          <Button variant="secondary" onClick={async () => { await api.confirmDuplicate(createdId, true); navigate(`/grievances/${createdId}`); }}>
            Yes, mark as duplicate
          </Button>
          <Button variant="ghost" onClick={() => navigate(`/grievances/${createdId}`)}>
            No, it's a separate issue
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="font-display text-2xl font-semibold text-ink">Report an issue</h1>
      <Card className="mt-6 p-6">
        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div>
            <Label htmlFor="complaintPhone">Contact phone number *</Label>
            <TextField id="complaintPhone" type="tel" inputMode="tel" autoComplete="tel" required value={phone}
              onChange={(e) => setPhone(e.target.value)} placeholder="Enter a phone number for complaint follow-up" />
            <p className="mt-1 text-xs text-slatewick">Visible only to authorized administrators for complaint follow-up.</p>
            <FieldError>{errors.phone}</FieldError>
          </div>
          <div>
            <Label htmlFor="title">Title</Label>
            <TextField id="title" required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Overflowing garbage bin near the market" />
            <FieldError>{errors.title}</FieldError>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="description" className="mb-0">Description (English or Hindi)</Label>
              <div className="flex flex-wrap items-center gap-2">
                <select aria-label="Voice input language" value={voiceLanguage} onChange={(e) => setVoiceLanguage(e.target.value as "hi-IN" | "en-IN")} className="rounded-lg border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-100">
                  <option value="hi-IN">Hindi voice</option><option value="en-IN">English voice</option>
                </select>
                <button type="button" onClick={startVoiceInput} disabled={listening} className="text-xs font-medium text-emerald-400 underline disabled:opacity-50">
                  {listening ? "Listening…" : "🎙 Voice input"}
                </button>
                <button type="button" onClick={handleAiAssist} disabled={drafting}
                        className="text-xs font-medium text-ink underline disabled:opacity-50">
                  {drafting ? "Drafting…" : "✦ AI assist: polish & categorize"}
                </button>
              </div>
            </div>
            {voiceNote && <p role="status" className="mt-1 text-xs text-emerald-400">{voiceNote}</p>}
            <TextArea id="description" required rows={5} className="mt-1" value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe what's wrong, where, and for how long…" />
            <FieldError>{errors.description}</FieldError>
            {draftNote && <p className="mt-1 text-xs text-slatewick">{draftNote}</p>}
          </div>

          <div>
            <Label htmlFor="category">Category (optional — AI will suggest one if left blank)</Label>
            <select id="category" value={category} onChange={(e) => setCategory(e.target.value as GrievanceCategory)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="">Let AI suggest a category</option>
              {CATEGORY_OPTIONS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="areaName">Area / ward / locality</Label>
              <TextField id="areaName" value={areaName} onChange={(e) => setAreaName(e.target.value)} placeholder="e.g. Sector 142" />
            </div>
            <div>
              <Label htmlFor="addressText">Landmark / address</Label>
              <TextField id="addressText" value={addressText} onChange={(e) => setAddressText(e.target.value)} placeholder="e.g. Near the community hall" />
            </div>
          </div>

          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <Label className="mb-0">Pin the exact location (optional)</Label>
              <Button type="button" variant="secondary" onClick={useMyLocation} disabled={locating}>
                {locating ? "Finding location…" : "◎ Use my current location"}
              </Button>
            </div>
            {locationNote && <p role="status" className="mb-2 text-xs text-emerald-400">{locationNote}</p>}
            <LocationPickerMap value={location} onChange={(lat, lng) => setLocation({ lat, lng })} />
            {location && (
              <label className="mt-2 flex items-start gap-2 text-sm text-slatewick">
                <input type="checkbox" checked={consentLocation} onChange={(e) => setConsentLocation(e.target.checked)} className="mt-0.5" />
                I consent to attaching this precise location to my complaint.
              </label>
            )}
            <FieldError>{errors.location}</FieldError>
          </div>

          <div>
            <Label htmlFor="image">Photo evidence (optional)</Label>
            <input id="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageChange}
                   className="block w-full text-sm text-slatewick file:mr-3 file:rounded-lg file:border-0 file:bg-ink file:px-3 file:py-2 file:text-sm file:text-white" />
            {imagePreview && <img src={imagePreview} alt="Preview of the uploaded complaint photo" className="mt-2 h-32 w-32 rounded-lg object-cover" />}
            {image && (
              <label className="mt-2 flex items-start gap-2 text-sm text-slatewick">
                <input type="checkbox" checked={consentImage} onChange={(e) => setConsentImage(e.target.checked)} className="mt-0.5" />
                I consent to attaching this photo to my complaint.
              </label>
            )}
            <FieldError>{errors.image}</FieldError>
          </div>

          <FieldError>{errors.form}</FieldError>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Submitting…" : "Submit complaint"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
