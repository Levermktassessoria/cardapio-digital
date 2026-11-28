"use client";

import { useState } from "react";

export function ReviewForm({
  restaurantSlug,
  brandColor,
}: {
  restaurantSlug: string;
  brandColor: string;
}) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit() {
    if (rating === 0) return;
    setSubmitting(true);
    await fetch("/api/reviews", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ restaurantSlug, rating, comment, customerName }),
    });
    setSubmitting(false);
    setSent(true);
  }

  if (sent) {
    return (
      <div className="rounded-xl border bg-white p-4 text-center">
        <p className="font-medium">Obrigado pela sua avaliação!</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border bg-white p-4">
      <p className="mb-2 text-sm font-medium text-neutral-700">Avalie a sua experiência</p>
      <div className="mb-3 flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            onClick={() => setRating(star)}
            className="text-3xl leading-none"
            style={{ color: star <= rating ? brandColor : "#d4d4d4" }}
            aria-label={`${star} estrelas`}
          >
            ★
          </button>
        ))}
      </div>
      <input
        placeholder="O seu nome (opcional)"
        value={customerName}
        onChange={(e) => setCustomerName(e.target.value)}
        className="mb-2 w-full rounded-lg border px-3 py-2 text-sm"
      />
      <textarea
        placeholder="Comentário (opcional)"
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        className="mb-3 w-full rounded-lg border px-3 py-2 text-sm"
        rows={3}
      />
      <button
        onClick={submit}
        disabled={rating === 0 || submitting}
        className="w-full rounded-lg py-2 font-medium text-white disabled:opacity-50"
        style={{ backgroundColor: brandColor }}
      >
        {submitting ? "Enviando..." : "Enviar avaliação"}
      </button>
    </div>
  );
}
