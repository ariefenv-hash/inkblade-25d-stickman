import { X } from 'lucide-react';

interface ControlsGuideModalProps {
  onClose: () => void;
}

export function ControlsGuideModal({ onClose }: ControlsGuideModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl panel-obsidian rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">
              操作指南与2.5D格斗机制
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              支持单人全键盘、同屏双人无冲键位（无需小键盘）以及移动端触控虚拟摇杆。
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-5">
          {/* P1 Controls */}
          <div className="bg-[#0a0e15]/80 border border-white/[0.07] rounded-xl p-4">
            <h3 className="text-sm font-bold text-amber-300 mb-3">
              单人模式 / 双人P1键位
            </h3>
            <div className="space-y-2.5 text-xs">
              <Row label="2.5D移动 (X轴 + Z纵深)" keys={['W', 'A', 'S', 'D']} note="单人兼容方向键" />
              <Row label="跳跃 / 二段追击" keys={['Space', 'C']} />
              <Row label="轻击 (连点四连斩)" keys={['F']} note="单人兼容 J" />
              <Row label="重击 (挑飞 / 破防)" keys={['G']} note="单人兼容 K" />
              <Row label="闪避 / 精准弹反格挡" keys={['H']} note="单人兼容 L" />
              <Row label="职业技能 1 / 技能 2" keys={['R', 'T']} note="单人兼容 U/I" />
              <Row label="觉醒奥义 (100%能量)" keys={['Y']} note="单人兼容 O" />
            </div>
          </div>

          {/* P2 Controls */}
          <div className="bg-[#0a0e15]/80 border border-white/[0.07] rounded-xl p-4">
            <h3 className="text-sm font-bold text-cyan-300 mb-3">
              本地双人对战 · P2专属键位
            </h3>
            <div className="space-y-2.5 text-xs">
              <Row label="2.5D移动 (X轴 + Z纵深)" keys={['↑', '↓', '←', '→']} />
              <Row label="跳跃" keys={['M']} note="或 Num0" />
              <Row label="轻击" keys={['J']} note="或 Num1" />
              <Row label="重击" keys={['K']} note="或 Num2" />
              <Row label="闪避 / 精准弹反格挡" keys={['L']} note="或 Num3" />
              <Row label="职业技能 1 / 技能 2" keys={['U', 'I']} note="或 Num4/5" />
              <Row label="觉醒奥义" keys={['O']} note="或 Num6" />
            </div>
          </div>
        </div>

        {/* Core Mechanics */}
        <div className="mt-5 bg-[#0a0e15]/75 border border-white/[0.07] rounded-xl p-4">
          <h3 className="text-sm font-bold text-white mb-3">
            核心战斗技巧
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs text-slate-300 leading-relaxed">
            <div>
              <span className="text-cyan-300 font-semibold">纵深闪避与走位：</span>
              按 W/S 或 ↑/↓ 可沿2.5D纵深上下绕行，躲避直线剑气与长枪突刺并切入敌人侧翼。
            </div>
            <div>
              <span className="text-amber-300 font-semibold">精准弹反 (Just Guard)：</span>
              原地长按格挡键的前 0.2 秒为金色弹反窗口，成功弹反可免疫伤害、回复能量并震退敌人。
            </div>
            <div>
              <span className="text-rose-300 font-semibold">分支连招与浮空追击：</span>
              尝试「轻→重」挑飞敌人，立刻按跳起接「空中轻→空中重」下砸，或以技能取消收招后摇！
            </div>
            <div>
              <span className="text-emerald-300 font-semibold">首领破防条与二阶段：</span>
              持续压制或弹反首领可削减其黄色护盾条，清空后触发「破防硬直」，此时受击伤害提高 25%。
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Row({
  label,
  keys,
  note,
}: {
  label: string;
  keys: string[];
  note?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 py-1 border-b border-white/[0.06] last:border-b-0">
      <span className="text-slate-300">{label}</span>
      <div className="flex items-center gap-1.5 shrink-0">
        {note && <span className="text-[11px] text-slate-500">{note}</span>}
        <div className="flex items-center gap-1">
          {keys.map((k) => (
            <kbd key={k} className="keycap">
              {k}
            </kbd>
          ))}
        </div>
      </div>
    </div>
  );
}
