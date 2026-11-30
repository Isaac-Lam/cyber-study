import React, { useEffect, useState } from 'react';
import { Cloud, Download, LogOut, Save, ShieldCheck, Trash2, X } from 'lucide-react';
import { GRADES, getGradeLabel } from '../data/curriculumData';
import { useModalA11y } from '../hooks/useModalA11y';
import type { GradeNumber, UserAccount } from '../types/study';

export interface AccountModalProps {
  readonly isOpen: boolean;
  readonly currentAccount: UserAccount;
  readonly backendOnline: boolean;
  readonly onUpdateProfile: (
    childName: string,
    grade: GradeNumber
  ) => Promise<{ readonly ok: boolean; readonly error?: string }>;
  readonly onOpenParentControl: () => void;
  readonly onLogoutAccount: () => Promise<void> | void;
  readonly onExportData?: () => Promise<unknown>;
  readonly onDeleteAccount?: (
    password: string
  ) => Promise<{ readonly ok: boolean; readonly error?: string }>;
  readonly onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  isOpen,
  currentAccount,
  backendOnline,
  onUpdateProfile,
  onOpenParentControl,
  onLogoutAccount,
  onExportData,
  onDeleteAccount,
  onClose,
}) => {
  const [childName, setChildName] = useState(currentAccount.name);
  const [grade, setGrade] = useState<GradeNumber>(currentAccount.grade);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setChildName(currentAccount.name);
      setGrade(currentAccount.grade);
      setErrorMsg('');
    }
  }, [isOpen, currentAccount.name, currentAccount.grade]);

  const dialogRef = useModalA11y({ isOpen, onClose });

  if (!isOpen) return null;

  const stampChar =
    currentAccount.avatarEmoji.length === 1 &&
    !/[\uD800-\uDFFF]/.test(currentAccount.avatarEmoji)
      ? currentAccount.avatarEmoji
      : currentAccount.name.slice(0, 1) || '家';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setErrorMsg('');
    if (!childName.trim()) {
      setErrorMsg('请输入孩子姓名');
      return;
    }
    setSaving(true);
    const res = await onUpdateProfile(childName.trim(), grade);
    setSaving(false);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  return (
    <div
      ref={dialogRef as React.RefObject<HTMLDivElement>}
      role="dialog"
      aria-modal="true"
      aria-label="家庭账号资料"
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/50 dark:bg-dark-background/80 p-4"
    >
      <div className="w-full max-w-lg overflow-hidden rounded-lg border-[1.5px] border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface shadow-keycap dark:shadow-keycap-dark animate-ink-fade">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-rule-divider dark:border-dark-rule-divider px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-md border-[1.5px] border-warning font-serif text-lg font-bold text-warning">
              {stampChar}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-base font-bold text-on-surface dark:text-dark-on-surface">
                  {currentAccount.name}
                </h2>
                <span className="rounded-sm border border-primary/40 bg-primary-container dark:bg-dark-primary-container px-1.5 py-0.5 text-[10px] font-semibold text-primary dark:text-on-primary">
                  {currentAccount.role === 'admin' ? '教研管理员' : '家庭家长'}
                </span>
              </div>
              <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                <Cloud className="h-3 w-3 text-success" strokeWidth={1.5} />
                <span>
                  @{currentAccount.username ?? 'family'} · {getGradeLabel(currentAccount.grade)}
                  {backendOnline ? ' · 云端已连接' : ' · 后端未连接'}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭账号弹窗"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-surface-border dark:border-dark-surface-border text-on-surface-variant dark:text-dark-on-surface-variant hover:border-primary"
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Edit Child Profile */}
          <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="account-child-name"
                className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface"
              >
                孩子姓名
              </label>
              <input
                id="account-child-name"
                type="text"
                value={childName}
                onChange={(e) => {
                  setChildName(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="输入孩子姓名"
                className="w-full rounded-md border-[1.5px] border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm text-on-surface dark:text-dark-on-surface focus:border-primary focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-on-surface dark:text-dark-on-surface">
                当前年级
              </span>
              <div className="grid grid-cols-3 gap-2">
                {GRADES.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGrade(g.id as GradeNumber)}
                    className={`rounded-md border py-2 text-xs font-semibold transition-colors ${
                      grade === g.id
                        ? 'border-primary bg-highlighter-soft dark:bg-dark-highlighter-soft text-primary dark:text-highlighter font-bold'
                        : 'border-surface-border dark:border-dark-surface-border bg-surface dark:bg-dark-surface text-on-surface dark:text-dark-on-surface hover:border-primary/60'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            {errorMsg && (
              <p className="text-xs font-semibold text-warning">{errorMsg}</p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="stationery-btn-primary w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-sm font-bold disabled:opacity-60"
            >
              <Save className="h-4 w-4" strokeWidth={1.5} />
              <span>{saving ? '保存中...' : '保存孩子资料'}</span>
            </button>
          </form>

          {/* Privacy / data actions */}
          {backendOnline && (onExportData || onDeleteAccount) && (
            <div className="space-y-2 border-t border-rule-divider dark:border-dark-rule-divider pt-4">
              <p className="text-[11px] text-on-surface-variant dark:text-dark-on-surface-variant">
                数据权利：可导出练习记录，或确认密码后注销账号（删除云端关联数据）。详见{' '}
                <a
                  href="/privacy.html"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-primary dark:text-dark-success underline-offset-2 hover:underline"
                >
                  《隐私说明》
                </a>
              </p>
              <div className="flex flex-wrap gap-2">
                {onExportData && (
                  <button
                    type="button"
                    onClick={() => void onExportData()}
                    className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                  >
                    <Download className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>导出学习数据</span>
                  </button>
                )}
                {onDeleteAccount && (
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm((v) => !v)}
                    className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-warning"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>注销账号</span>
                  </button>
                )}
              </div>
              {showDeleteConfirm && onDeleteAccount && (
                <div className="space-y-2 rounded-md border border-warning/40 bg-warning-container/40 p-3">
                  <p className="text-xs text-warning dark:text-dark-warning font-semibold">
                    注销不可恢复。请输入登录密码确认：
                  </p>
                  <input
                    type="password"
                    value={deletePassword}
                    onChange={(e) => setDeletePassword(e.target.value)}
                    placeholder="登录密码"
                    className="w-full rounded-md border border-surface-border dark:border-dark-surface-border bg-background dark:bg-dark-surface-muted px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      void (async () => {
                        const res = await onDeleteAccount(deletePassword);
                        if (res.ok) onClose();
                        else setErrorMsg(res.error || '注销失败');
                      })();
                    }}
                    className="stationery-btn-red inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold"
                  >
                    <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                    <span>确认注销并删除数据</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Actions Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule-divider dark:border-dark-rule-divider pt-4">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenParentControl();
              }}
              className="stationery-btn-outline inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-primary" strokeWidth={1.5} />
              <span>家长设置与 PIN 锁</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void onLogoutAccount();
                onClose();
              }}
              className="stationery-btn-red inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold"
            >
              <LogOut className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>退出登录</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AccountModal;
