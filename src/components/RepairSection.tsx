import React, { useRef, useState } from 'react';
import { Check, Clock, MessageCircle, Wrench } from 'lucide-react';
import { REPAIR_SERVICES, STORE_INFO } from '../types/catalog';
import { buildRepairWhatsappUrl } from '../utils/whatsapp';

interface RepairSectionProps {
  whatsappNumber: string;
}

export function RepairSection({ whatsappNumber }: RepairSectionProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deviceBrandModel, setDeviceBrandModel] = useState('');
  const [serviceType, setServiceType] = useState<string>(REPAIR_SERVICES[0]);
  const [urgency, setUrgency] = useState<'Normal' | 'Urgente (mesmo dia)'>('Normal');
  const [issueDescription, setIssueDescription] = useState('');
  const [formError, setFormError] = useState('');
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const waAnchorRef = useRef<HTMLAnchorElement | null>(null);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');

    if (customerName.trim().length < 2) {
      setFormError('Por favor, informe seu nome completo.');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 8) {
      setFormError('Informe um número de telefone ou WhatsApp válido para retorno.');
      return;
    }
    if (deviceBrandModel.trim().length < 2) {
      setFormError('Informe a marca e o modelo do aparelho (ex: iPhone 13 Pro).');
      return;
    }

    const url = buildRepairWhatsappUrl(whatsappNumber, {
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      deviceBrandModel: deviceBrandModel.trim(),
      serviceType,
      issueDescription: issueDescription.trim(),
      urgency,
    });

    setGeneratedUrl(url);
    requestAnimationFrame(() => {
      waAnchorRef.current?.click();
    });
  }

  return (
    <section
      id="assistencia"
      className="border-t border-white/10 bg-[#0F0F12] py-20 lg:py-28"
    >
      <div className="mx-auto max-w-[1200px] px-6">
        <div className="grid items-stretch gap-12 lg:grid-cols-12 lg:gap-14">
          {/* Left column: Repair capabilities */}
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <p className="font-mono text-xs font-medium tracking-wider text-amber-400">
                Laboratório Técnico Especializado
              </p>
              <h2 className="mt-3 text-balance font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Assistência técnica para smartphones e dispositivos Apple
              </h2>
              <p className="mt-4 text-base leading-relaxed text-zinc-400">
                Diagnóstico preciso em bancada própria no Centro de Porto Nacional.
                Peças selecionadas, transparência no orçamento e agilidade para você não ficar desconectado.
              </p>

              <ul className="mt-8 space-y-3.5 border-t border-white/10 pt-7">
                {REPAIR_SERVICES.map((service) => (
                  <li key={service} className="flex items-center gap-3 text-sm text-zinc-200">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-400/15 text-amber-400">
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <span>{service}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-10 rounded-xl border border-white/10 bg-[#151519] p-5">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <div className="text-sm">
                  <p className="font-semibold text-white">Horário da Assistência</p>
                  <p className="mt-1 text-zinc-400">{STORE_INFO.hoursWeek}</p>
                  <p className="text-zinc-400">{STORE_INFO.hoursSaturday}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right column: Interactive WhatsApp Repair Intake Form */}
          <div className="lg:col-span-7">
            <div className="h-full rounded-2xl border border-white/10 bg-[#151519] p-6 sm:p-8 lg:p-10">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400 text-zinc-950">
                  <Wrench className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-display text-xl font-bold text-white">
                    Solicitar orçamento técnico
                  </h3>
                  <p className="text-xs text-zinc-400">
                    Preencha os dados do aparelho para agilizar seu atendimento no WhatsApp
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} className="mt-7 space-y-5" noValidate>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="repair-name"
                      className="block text-xs font-medium text-zinc-300"
                    >
                      Seu nome
                    </label>
                    <input
                      id="repair-name"
                      type="text"
                      required
                      maxLength={80}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Ex: João Silva"
                      className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="repair-phone"
                      className="block text-xs font-medium text-zinc-300"
                    >
                      Seu WhatsApp
                    </label>
                    <input
                      id="repair-phone"
                      type="tel"
                      required
                      maxLength={20}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="(63) 99999-9999"
                      className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="repair-device"
                      className="block text-xs font-medium text-zinc-300"
                    >
                      Aparelho e modelo
                    </label>
                    <input
                      id="repair-device"
                      type="text"
                      required
                      maxLength={80}
                      value={deviceBrandModel}
                      onChange={(e) => setDeviceBrandModel(e.target.value)}
                      placeholder="Ex: iPhone 13 Pro / Redmi Note 13"
                      className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="repair-service"
                      className="block text-xs font-medium text-zinc-300"
                    >
                      Serviço necessário
                    </label>
                    <select
                      id="repair-service"
                      value={serviceType}
                      onChange={(e) => setServiceType(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#0B0B0C] px-4 py-3 text-sm text-white focus:border-amber-400 focus:outline-none"
                    >
                      {REPAIR_SERVICES.map((srv) => (
                        <option key={srv} value={srv}>
                          {srv}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-zinc-300">
                    Prioridade do atendimento
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-3">
                    {(['Normal', 'Urgente (mesmo dia)'] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setUrgency(option)}
                        className={`rounded-xl border px-4 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                          urgency === option
                            ? 'border-amber-400 bg-amber-400/10 text-amber-300'
                            : 'border-white/10 bg-[#0B0B0C] text-zinc-400 hover:border-white/25 hover:text-zinc-200'
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="repair-description"
                    className="block text-xs font-medium text-zinc-300"
                  >
                    O que aconteceu com o aparelho?
                  </label>
                  <textarea
                    id="repair-description"
                    rows={3}
                    maxLength={400}
                    value={issueDescription}
                    onChange={(e) => setIssueDescription(e.target.value)}
                    placeholder="Ex: A tela trincou após queda, mas o touch ainda funciona; ou bateria descarregando rápido."
                    className="mt-1.5 w-full resize-none rounded-xl border border-white/10 bg-[#0B0B0C] px-4 py-3 text-sm text-white placeholder:text-zinc-500 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                {formError && (
                  <p role="alert" className="text-xs font-medium text-rose-400">
                    {formError}
                  </p>
                )}

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-amber-400 px-6 py-3.5 text-sm font-semibold text-zinc-950 transition-colors hover:bg-amber-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" />
                  <span>Enviar diagnóstico para o WhatsApp</span>
                </button>

                <a
                  ref={waAnchorRef}
                  href={generatedUrl ?? '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hidden"
                  aria-hidden="true"
                >
                  Abrir WhatsApp
                </a>

                {generatedUrl && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4">
                    <p className="text-xs font-medium text-emerald-300">
                      Dados formatados com sucesso. Caso a conversa não tenha aberto automaticamente, clique no botão abaixo:
                    </p>
                    <a
                      href={generatedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-emerald-400"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      <span>Abrir conversa no WhatsApp</span>
                    </a>
                  </div>
                )}
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
