import { Check, Download, RotateCcw, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { getAllImplementedStages } from '../game/data/stages';
import { exportSlotAsJson, parseImportedSlotJson } from '../game/storage/saveSystem';
import { SaveSlotData } from '../game/types';

interface SaveManagerModalProps {
  slots: Record<1 | 2 | 3, SaveSlotData>;
  activeSlotId: 1 | 2 | 3;
  onSelectSlot: (slotId: 1 | 2 | 3) => void;
  onRenameSlot: (slotId: 1 | 2 | 3, name: string) => void;
  onImportSlot: (slotId: 1 | 2 | 3, data: SaveSlotData) => void;
  onResetSlot: (slotId: 1 | 2 | 3) => void;
  onClose: () => void;
}

export function SaveManagerModal({
  slots,
  activeSlotId,
  onSelectSlot,
  onRenameSlot,
  onImportSlot,
  onResetSlot,
  onClose,
}: SaveManagerModalProps) {
  const [confirmResetId, setConfirmResetId] = useState<1 | 2 | 3 | null>(null);
  const [editingId, setEditingId] = useState<1 | 2 | 3 | null>(null);
  const [draftName, setDraftName] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const importTargetSlotRef = useRef<1 | 2 | 3>(activeSlotId);

  const totalStages = getAllImplementedStages().length;

  const handleExport = (slot: SaveSlotData) => {
    const json = exportSlotAsJson(slot);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inkblade_slot_${slot.slotId}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setFeedback(`已导出存档槽 ${slot.slotId} 的 JSON 备份文件。`);
  };

  const handleTriggerImport = (slotId: 1 | 2 | 3) => {
    importTargetSlotRef.current = slotId;
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedSlotJson(text, importTargetSlotRef.current);
      if (!parsed) {
        setFeedback('存档文件格式无效，请确认是否为本游戏导出的 JSON 存档。');
        return;
      }
      onImportSlot(importTargetSlotRef.current, parsed);
      setFeedback(`已成功导入数据至存档槽 ${importTargetSlotRef.current}。`);
    } catch {
      setFeedback('读取存档文件失败，请重试。');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl panel-obsidian rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              本地多槽位存档管理
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              主线星级、职业熟练度与无尽试炼纪录自动保存至本地，支持 JSON 导出与导入迁移。
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-white/[0.06] text-slate-300 hover:text-white hover:bg-white/[0.12] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleFileChange}
          className="hidden"
        />

        {feedback && (
          <div className="mt-4 px-4 py-2.5 rounded-lg bg-cyan-500/15 border border-cyan-500/40 text-xs text-cyan-200 flex items-center justify-between">
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-cyan-300 hover:text-white cursor-pointer ml-4"
            >
              关闭
            </button>
          </div>
        )}

        <div className="mt-5 space-y-3.5">
          {([1, 2, 3] as const).map((slotId) => {
            const slot = slots[slotId];
            const isActive = slotId === activeSlotId;
            const clearedCount = Object.values(slot.stageProgress).filter(
              (p) => p.cleared
            ).length;
            const totalStars = Object.values(slot.stageProgress).reduce(
              (sum, p) => sum + p.stars,
              0
            );
            const totalKOs = Object.values(slot.classMastery).reduce(
              (sum, m) => sum + m.totalKOs,
              0
            );

            return (
              <div
                key={slotId}
                className={`rounded-xl border p-4 transition-colors ${
                  isActive
                    ? 'bg-[#121926]/95 border-cyan-400/50 shadow-[0_0_24px_-10px_rgba(34,211,238,0.4)]'
                    : 'bg-[#0b1018]/80 border-white/[0.07]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    {editingId === slotId ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={draftName}
                          maxLength={18}
                          onChange={(e) => setDraftName(e.target.value)}
                          className="px-2.5 py-1 text-sm rounded-md bg-slate-950 border border-slate-600 text-white focus:outline-none focus:border-cyan-400"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (draftName.trim()) {
                              onRenameSlot(slotId, draftName.trim());
                            }
                            setEditingId(null);
                          }}
                          className="px-2.5 py-1 text-xs rounded-md bg-cyan-500 text-slate-950 font-semibold cursor-pointer"
                        >
                          保存
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <h3 className="text-base font-bold text-white">
                          槽位 {slotId} · {slot.profileName}
                        </h3>
                        {isActive && (
                          <span className="text-xs font-semibold text-cyan-300">
                            当前使用中
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(slotId);
                            setDraftName(slot.profileName);
                          }}
                          className="text-xs text-slate-400 hover:text-slate-200 underline cursor-pointer"
                        >
                          改名
                        </button>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 mt-1.5 font-mono-num">
                      <span>
                        主线进度 {clearedCount}/{totalStages} 关
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>总星数 {totalStars} ★</span>
                      <span aria-hidden="true">·</span>
                      <span>无限最高 {slot.endlessBestWave} 波</span>
                      <span aria-hidden="true">·</span>
                      <span>累计击破 {totalKOs}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!isActive && (
                      <button
                        type="button"
                        onClick={() => onSelectSlot(slotId)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500 text-slate-950 text-xs font-semibold hover:bg-cyan-400 cursor-pointer whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        切换使用
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleExport(slot)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.07] text-slate-200 text-xs hover:bg-white/[0.13] cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      导出
                    </button>

                    <button
                      type="button"
                      onClick={() => handleTriggerImport(slotId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.07] text-slate-200 text-xs hover:bg-white/[0.13] cursor-pointer whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      导入
                    </button>

                    {confirmResetId === slotId ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onResetSlot(slotId);
                            setConfirmResetId(null);
                            setFeedback(`存档槽 ${slotId} 已重置。`);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          确认清空
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetId(null)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs cursor-pointer"
                        >
                          取消
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmResetId(slotId)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/12 border border-rose-500/30 text-rose-300 text-xs hover:bg-rose-500/22 cursor-pointer whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        重置
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
