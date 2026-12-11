"use client";
// Blueprint: S04 Creative and Brief / generation slice A4 container.
import {useState} from "react";
import {apiJson} from "../lib/workspace-session";
import GenerationPanel, {
  type GenerationJobView,
  type GenerationPanelProps,
  type GenerationPriceView,
  type GenerationRefusalView,
  type PublishCheckView,
} from "../features/generation/GenerationPanel";

/**
 * The container. Every number it shows comes from the API, never from this file: the price from the
 * adapter, the cap from the setting, the refusal from the service that produced it. If the service is
 * unavailable the panel shows that it cannot price the job, rather than a guess.
 */
export default function GenerationStudio({brandName, model, capMinor, committedMinor}: {
  brandName: string; model: string; capMinor: number; committedMinor: number;
}) {
  const [price, setPrice] = useState<GenerationPriceView | null>(null);
  const [refusal, setRefusal] = useState<GenerationRefusalView | null>(null);
  const [job, setJob] = useState<GenerationJobView | null>(null);
  const [publish, setPublish] = useState<PublishCheckView | null>(null);
  const [busy, setBusy] = useState(false);

  const guard = async (work: () => Promise<void>) => {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      // A refusal is data: the service sends the code, the level and the numbers, and they are shown as sent.
      const body = (error as {body?: Partial<GenerationRefusalView>}).body;
      setRefusal(body?.code
        ? {code: body.code, ...(body.level ? {level: body.level} : {}), detail: body.detail ?? "Refused by the generation service"}
        : {code: "UNAVAILABLE", detail: error instanceof Error ? error.message : "The generation service is unavailable"});
    } finally {
      setBusy(false);
    }
  };

  const props: GenerationPanelProps = {
    brandName, model, capMinor, committedMinor, price, refusal, job, publish,
    onPrice: () => void guard(async () => {
      setRefusal(null);
      setPrice(await apiJson<GenerationPriceView>("generation/price", {method: "POST", body: {modelKey: model.split(" ")[0], count: 2}}));
    }),
    onGenerate: () => void guard(async () => {
      setRefusal(null);
      const created = await apiJson<GenerationJobView & {refusal?: GenerationRefusalView}>("generation/jobs", {method: "POST", body: {model, count: 2}});
      if (created.refusal) setRefusal(created.refusal);
      setJob(created);
      setPublish(await apiJson<PublishCheckView>(`generation/jobs/${created.id}/publish-check`));
    }),
    onApprove: () => void guard(async () => {
      if (!job) return;
      const approved = await apiJson<GenerationJobView>(`generation/jobs/${job.id}/approve`, {method: "POST"});
      setJob(approved);
      setPublish(await apiJson<PublishCheckView>(`generation/jobs/${job.id}/publish-check`));
    }),
    onPublish: () => void guard(async () => {
      if (!job) return;
      const check = await apiJson<PublishCheckView>(`generation/jobs/${job.id}/publish`, {method: "POST"});
      setPublish(check);
    }),
  };

  return (
    <div aria-busy={busy}>
      <GenerationPanel {...props} />
    </div>
  );
}
