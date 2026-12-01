import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  RotateCcw,
  Save,
  Target,
  Unlock,
} from 'lucide-react';
import { DIFFICULTIES, GRADES } from '../../data/curriculumData';
import type {
  DifficultyLevel,
  GradeNumber,
  ParentSettings,
} from '../../types/study';

export interface AdminParentSettingsPanelProps {
  readonly settings: ParentSettings;
  readonly studentName: string;
  readonly backendOnline: boolean;
  readonly isAuthenticated: boolean;
  readonly isOfflineMode: boolean;
  readonly onSaveSettings: (next: ParentSettings) => void;
  readonly className?: string;
}

const DAILY_GOALS: readonly (10 | 15 | 20 | 30)[] = [10, 15, 20, 30];

export const AdminParentSettingsPanel: React.FC<
  AdminParentSettingsPanelProps
> = ({
  settings,
  studentName,
  backendOnline,
  isAuthenticated,
  isOfflineMode,
  onSaveSettings,
  className = '',
}) => {
  const [draft, setDraft] = useState<ParentSettings>(settings);
  const [newPin, setNewPin] = useState('');
  const [showCurrentPin, setShowCurrentPin] = useState(false);
  const [pinError, setPinError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    setDraft(settings);
    setNewPin('');
    setPinError('');
  }, [settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPinError('');
    setSavedNotice('');

    const trimmedPin = newPin.trim();
    if (trimmedPin.length > 0 && !/^\d{4}$/.test(trimmedPin)) {
      setPinError('家长守护 PIN 码必须为 4 位数字');
      return;
    }

    const nextSettings: ParentSettings = {
      ...draft,
      pin: trimmedPin.length === 4 ? trimmedPin : draft.pin,
    };

    onSaveSettings(nextSettings);
    setNewPin('');
    setSavedNotice(
      backendOnline && isAuthenticated && !isOfflineMode
        ? '孩子学习目标与锁级设置已保存并同步至云端 SQLite'
        : '孩子学习目标与锁级设置已保存到本地账号'
    );
  };

  const handleReset = () => {
    setDraft(settings);
    setNewPin('');
    setPinError('');
    setSavedNotice('');
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={`stationery-sheet p-5 md:p-6 space-y-6 ${className}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule-divider dark:border-dark-rule-divider pb-4">
        <div className="flex items-center gap-2.5">
          <Target
            className="h-5 w-5 text-primary dark:text-dark-success"
            strokeWidth={1.5}
          />
          <div>
            <h2 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
              孩子与每日目标设置
            </h2>
            <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
              管理对象：{studentName} · 同步设定默认年级锁、难度锁、每日刷题打卡目标及 4 位家长守护 PIN
            </p>
          </div>
        </div>

        <span
          className={`rounded-sm border px-2.5 py-1 font-mono text-[11px] font-semibold ${
            backendOnline && isAuthenticated && !isOfflineMode
              ? 'border-success/40 bg-success-container dark:bg-dark-success-container text-success dark:text-dark-success'
              : 'border-surface-border dark:border-dark-surface-border bg-surface-muted dark:bg-dark-surface-muted text-on-surface-variant dark:text-dark-on-surface-variant'
          }`}
        >
          {backendOnline && isAuthenticated && !isOfflineMode
            ? 'SQLite 云端实时同步'
            : '本地存储模式'}
        </span>
      </div>

      {/* Grade Lock & Default Grade */}
      <div className="border-b border-rule-divider dark:border-dark-rule-divider pb-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {draft.lockGrade ? (
              <Lock
                className="h-4 w-4 text-primary dark:text-dark-success"
                strokeWidth={1.5}
              />
            ) : (
              <Unlock
                className="h-4 w-4 text-on-surface-variant dark:text-dark-on-surface-variant"
                strokeWidth={1.5}
              />
            )}
            <div>
              <p className="text-sm font-semibold text-on-surface dark:text-dark-on-surface">
                锁定孩子默认年级
              </p>
              <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                开启后，同步出题页将默认固定在设定年级，防止误选跨年级试卷
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setDraft((d) => ({ ...d, lockGrade: !d.lockGrade }))
            }
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
              draft.lockGrade
                ? 'border-primary bg-primary text-on-primary'
                : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            {draft.lockGrade ? '已锁定年级' : '允许自由切换'}
          </button>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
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
              className={`rounded-md border py-2 text-xs font-semibold transition-colors ${
                draft.defaultGrade === g.id
                  ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-primary dark:text-highlighter'
                  : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary/60'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Difficulty Lock & Default Difficulty */}
      <div className="border-b border-rule-divider dark:border-dark-rule-divider pb-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {draft.lockDifficulty ? (
              <Lock
                className="h-4 w-4 text-primary dark:text-dark-success"
                strokeWidth={1.5}
              />
            ) : (
              <Unlock
                className="h-4 w-4 text-on-surface-variant dark:text-dark-on-surface-variant"
                strokeWidth={1.5}
              />
            )}
            <div>
              <p className="text-sm font-semibold text-on-surface dark:text-dark-on-surface">
                锁定默认刷题难度
              </p>
              <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                可统一规定孩子日常以「基础巩固」「同步提升」或「培优拓展」作为起步难度
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setDraft((d) => ({ ...d, lockDifficulty: !d.lockDifficulty }))
            }
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors ${
              draft.lockDifficulty
                ? 'border-primary bg-primary text-on-primary'
                : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            {draft.lockDifficulty ? '已锁定难度' : '允许自由切换'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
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
              className={`rounded-md border p-3 text-left transition-colors ${
                draft.defaultDifficulty === tier.id
                  ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-on-surface dark:text-highlighter'
                  : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary/60'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold">{tier.label}</span>
                <span className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                  {tier.badge}
                </span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-on-surface-variant dark:text-dark-on-surface-variant">
                {tier.hint}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Daily Goal Count */}
      <div className="border-b border-rule-divider dark:border-dark-rule-divider pb-5 space-y-3">
        <div>
          <p className="text-sm font-semibold text-on-surface dark:text-dark-on-surface">
            每日打卡目标题量
          </p>
          <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
            用于计算首页与成绩页的每日刷题进度条与连续打卡目标
          </p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {DAILY_GOALS.map((goal) => (
            <button
              key={goal}
              type="button"
              onClick={() =>
                setDraft((d) => ({ ...d, dailyGoalCount: goal }))
              }
              className={`rounded-md border py-2.5 font-mono text-sm font-bold tabular-nums transition-colors ${
                draft.dailyGoalCount === goal
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary/60'
              }`}
            >
              每日 {goal} 题
            </button>
          ))}
        </div>
      </div>

      {/* 4-Digit Parent PIN */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound
              className="h-4 w-4 text-primary dark:text-dark-success"
              strokeWidth={1.5}
            />
            <div>
              <p className="text-sm font-semibold text-on-surface dark:text-dark-on-surface">
                4 位家长守护 PIN 码
              </p>
              <p className="text-xs text-on-surface-variant dark:text-dark-on-surface-variant">
                用于顶部导航栏「家长锁」快速弹窗验证（留空表示保持原 PIN 码不变）
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              role="switch"
              aria-checked={Boolean(draft.pinEnabled)}
              onClick={() =>
                setDraft((d) => ({ ...d, pinEnabled: !d.pinEnabled }))
              }
              className={`rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
                draft.pinEnabled
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-surface-border dark:border-dark-surface-border text-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              {draft.pinEnabled ? 'PIN 锁已开启' : 'PIN 锁已关闭'}
            </button>

            <button
              type="button"
              onClick={() => setShowCurrentPin((prev) => !prev)}
              className="rounded-md border border-surface-border dark:border-dark-surface-border px-2.5 py-1 font-mono text-xs text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary"
            >
              {showCurrentPin ? `当前 PIN：${draft.pin}` : '查看当前 PIN'}
            </button>
          </div>
        </div>

        <div className="max-w-xs space-y-1.5">
          <input
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={newPin}
            onChange={(e) => {
              setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4));
              setPinError('');
              setSavedNotice('');
            }}
            placeholder="输入新的 4 位数字（可选）"
            className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3.5 py-2.5 font-mono text-sm font-bold tracking-widest text-on-surface dark:text-dark-on-surface tabular-nums focus:border-primary focus:outline-none"
          />
          {pinError && (
            <p className="text-xs font-semibold text-warning dark:text-dark-warning">
              {pinError}
            </p>
          )}
        </div>
      </div>

      {savedNotice && (
        <div className="flex items-center gap-2 rounded-md border border-success/40 bg-success-container dark:bg-dark-success-container px-3.5 py-2.5 text-xs font-semibold text-success dark:text-dark-success">
          <CheckCircle2 className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          <span>{savedNotice}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-rule-divider dark:border-dark-rule-divider pt-4">
        <button
          type="button"
          onClick={handleReset}
          className="stationery-btn-outline inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>还原当前设置</span>
        </button>
        <button
          type="submit"
          className="stationery-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-bold"
        >
          <Save className="h-4 w-4" strokeWidth={1.5} />
          <span>保存并同步设置</span>
        </button>
      </div>
    </form>
  );
};

export default AdminParentSettingsPanel;
