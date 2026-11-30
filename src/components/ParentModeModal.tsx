import React, { useEffect, useState } from 'react';
import { KeyRound, Lock, ShieldCheck, Unlock, X } from 'lucide-react';
import { DIFFICULTIES, GRADES } from '../data/curriculumData';
import { useModalA11y } from '../hooks/useModalA11y';
import type {
  DifficultyLevel,
  GradeNumber,
  ParentSettings,
} from '../types/study';

export interface ParentModeModalProps {
  readonly isOpen: boolean;
  readonly settings: ParentSettings;
  readonly studentName: string;
  readonly pinUnlocked: boolean;
  readonly onUnlockPin: (
    pin: string
  ) => Promise<{ readonly ok: boolean; readonly error?: string }>;
  readonly onSave: (
    next: ParentSettings,
    options?: { readonly newPin?: string; readonly currentPin?: string }
  ) => Promise<{ readonly ok: boolean; readonly error?: string } | void>;
  readonly onClose: () => void;
}

const DAILY_GOALS: readonly (10 | 15 | 20 | 30)[] = [10, 15, 20, 30];

export const ParentModeModal: React.FC<ParentModeModalProps> = ({
  isOpen,
  settings,
  studentName,
  pinUnlocked,
  onUnlockPin,
  onSave,
  onClose,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [draft, setDraft] = useState<ParentSettings>(settings);
  const [newPin, setNewPin] = useState('');

  useEffect(() => {
    if (isOpen) {
      setDraft(settings);
      setPinInput('');
      setPinError('');
      setNewPin('');
    }
  }, [isOpen, settings]);

  const dialogRef = useModalA11y({ isOpen, onClose });

  if (!isOpen) return null;

  const needsPinGate = Boolean(settings.pinEnabled) && !pinUnlocked;

  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinInput)) {
      setPinError('请输入 4 位数字 PIN');
      return;
    }
    const res = await onUnlockPin(pinInput);
    if (res.ok) {
      setPinError('');
      setPinInput('');
    } else {
      setPinError(res.error || 'PIN 码不正确，请重新输入');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPin = /^\d{4}$/.test(newPin.trim()) ? newPin.trim() : undefined;
    if (draft.pinEnabled && !settings.pinSet && !cleanedPin) {
      setPinError('开启 PIN 锁前请先设置 4 位数字 PIN');
      return;
    }
    const res = await onSave(
      { ...draft, pin: undefined },
      cleanedPin ? { newPin: cleanedPin } : undefined
    );
    if (res && 'ok' in res && !res.ok) {
      setPinError(res.error || '保存失败');
      return;
    }
    onClose();
  };

  return (
    <div
      ref={dialogRef as React.RefObject<HTMLDivElement>}
      role="dialog"
      aria-modal="true"
      aria-label="家长控制模式"
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 dark:bg-dark-background/80 p-4"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-lg border-[1.5px] border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface shadow-keycap dark:shadow-keycap-dark animate-ink-fade">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-rule-divider dark:border-dark-rule-divider px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-primary" strokeWidth={1.5} />
            <div>
              <h2 className="font-serif text-lg font-bold text-on-surface dark:text-dark-on-surface">
                家长守护与规则设定
              </h2>
              <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                当前管理对象：{studentName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭家长模式弹窗"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-surface-border dark:border-dark-surface-border text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {needsPinGate ? (
          <form onSubmit={handleVerifyPin} className="p-6 space-y-5">
            <div className="rounded-md border border-rule-divider dark:border-dark-rule-divider bg-background dark:bg-dark-surface-muted p-4 text-xs leading-relaxed text-on-surface-variant dark:text-dark-on-surface-variant">
              已开启 4 位家长守护 PIN 锁，请输入 PIN 码以解锁年级锁定、刷题难度设定和每日目标配置。
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                4 位数字 PIN 码
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                  setPinError('');
                }}
                placeholder="••••"
                autoFocus
                className="w-full rounded-md border-[1.5px] border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-4 py-3.5 text-center font-mono text-2xl font-bold tracking-[0.75em] text-on-surface dark:text-dark-on-surface tabular-nums focus:border-primary focus:outline-none"
              />
              {pinError && (
                <p className="text-xs font-semibold text-warning">{pinError}</p>
              )}
            </div>

            <button
              type="submit"
              className="stationery-btn-primary w-full flex items-center justify-center gap-2 py-3 text-sm font-bold"
            >
              <KeyRound className="h-4 w-4" strokeWidth={1.5} />
              验证并进入家长控制
            </button>
          </form>
        ) : (
          <form onSubmit={handleSaveSettings} className="max-h-[75vh] overflow-y-auto p-6 space-y-5">
            {/* Grade Lock */}
            <div className="border-b border-rule-divider dark:border-dark-rule-divider pb-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {draft.lockGrade ? (
                    <Lock className="h-4 w-4 text-primary" strokeWidth={1.5} />
                  ) : (
                    <Unlock className="h-4 w-4 text-on-surface-variant dark:text-dark-on-surface-variant" strokeWidth={1.5} />
                  )}
                  <span className="text-sm font-semibold text-on-surface dark:text-dark-on-surface">
                    锁定孩子默认年级
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((d) => ({ ...d, lockGrade: !d.lockGrade }))
                  }
                  className={`rounded-sm border px-2.5 py-1 text-xs font-semibold ${
                    draft.lockGrade
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-surface-border dark:border-dark-surface-border text-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {draft.lockGrade ? '已锁定' : '未锁定'}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {GRADES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        defaultGrade: g.id as GradeNumber,
                      }))
                    }
                    className={`rounded-md py-2 text-xs font-semibold border ${
                      draft.defaultGrade === g.id
                        ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-primary dark:text-highlighter'
                        : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Difficulty Lock */}
            <div className="border-b border-rule-divider dark:border-dark-rule-divider pb-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {draft.lockDifficulty ? (
                    <Lock className="h-4 w-4 text-primary" strokeWidth={1.5} />
                  ) : (
                    <Unlock className="h-4 w-4 text-on-surface-variant dark:text-dark-on-surface-variant" strokeWidth={1.5} />
                  )}
                  <span className="text-sm font-semibold text-on-surface dark:text-dark-on-surface">
                    锁定默认刷题难度
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((d) => ({
                      ...d,
                      lockDifficulty: !d.lockDifficulty,
                    }))
                  }
                  className={`rounded-sm border px-2.5 py-1 text-xs font-semibold ${
                    draft.lockDifficulty
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-surface-border dark:border-dark-surface-border text-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {draft.lockDifficulty ? '已锁定' : '未锁定'}
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {DIFFICULTIES.map((tier) => (
                  <button
                    key={tier.id}
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({
                        ...d,
                        defaultDifficulty: tier.id as DifficultyLevel,
                      }))
                    }
                    className={`rounded-md py-2 text-xs font-semibold border ${
                      draft.defaultDifficulty === tier.id
                        ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-primary dark:text-highlighter'
                        : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    {tier.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Daily Target Question Count */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                每日打卡目标题量
              </label>
              <div className="grid grid-cols-4 gap-2">
                {DAILY_GOALS.map((goal) => (
                  <button
                    key={goal}
                    type="button"
                    onClick={() =>
                      setDraft((d) => ({ ...d, dailyGoalCount: goal }))
                    }
                    className={`rounded-md py-2 font-mono text-sm font-bold tabular-nums border ${
                      draft.dailyGoalCount === goal
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    {goal} 题
                  </button>
                ))}
              </div>
            </div>

            {/* Optional 4-Digit PIN Lock Toggle & Custom PIN */}
            <div className="border-t border-rule-divider dark:border-dark-rule-divider pt-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="block text-sm font-semibold text-on-surface dark:text-dark-on-surface">
                    开启 4 位 PIN 防孩子误操作锁
                  </span>
                  <span className="block text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                    默认关闭；开启后进入家长设置与后台管理需输入 PIN 码
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(draft.pinEnabled)}
                  onClick={() =>
                    setDraft((d) => ({ ...d, pinEnabled: !d.pinEnabled }))
                  }
                  className={`rounded-sm border px-2.5 py-1 text-xs font-semibold transition-colors ${
                    draft.pinEnabled
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-surface-border dark:border-dark-surface-border text-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  {draft.pinEnabled ? '已开启' : '未开启'}
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                  自定义 4 位家长 PIN 码（可选，留空保持当前 PIN）
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={newPin}
                  onChange={(e) =>
                    setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                  }
                  placeholder="输入新的 4 位数字"
                  className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 font-mono text-sm font-bold text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="stationery-btn-outline flex-1 py-2.5 text-sm font-semibold"
              >
                取消
              </button>
              <button
                type="submit"
                className="stationery-btn-primary flex-1 py-2.5 text-sm font-bold"
              >
                保存家长设定
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default ParentModeModal;
