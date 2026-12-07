import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Box, Button, Flex, Input, Text } from '@chakra-ui/react';
import { Download, HardDrive, ShieldCheck, Upload, Wrench, X } from 'lucide-react';
import { db, repairDatabaseData } from '../db/db';
import { useDbHealth, refreshStorageStatus } from '../db/dbHealth';
import {
    exportBackupToFile,
    importBackup,
    parseBackupFile,
    type BackupImportMode,
    type BackupPreview,
    type StudyNestBackup,
} from '../db/backup';
import {
    dismissBackupReminder,
    getLastBackupTimestamp,
    shouldShowBackupReminder,
} from '../db/backupReminder';
import { formatDurationHuman } from '../utils/duration';
import { showErrorToast, showSuccessToast } from '../utils/toast';

function formatBytes(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function SettingsDataSection({ dialogOpen }: { dialogOpen: boolean }) {
    const dbHealth = useDbHealth();
    const fileInputRef = useRef<HTMLInputElement | null>(null);

    const [videoCount, setVideoCount] = useState(0);
    const [showReminder, setShowReminder] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [repairing, setRepairing] = useState(false);
    const [repairSummary, setRepairSummary] = useState<string | null>(null);

    const [pendingBackup, setPendingBackup] = useState<{
        data: StudyNestBackup;
        preview: BackupPreview;
    } | null>(null);
    const [importError, setImportError] = useState<string | null>(null);
    const [importMode, setImportMode] = useState<BackupImportMode>('merge');
    const [replaceConfirmText, setReplaceConfirmText] = useState('');
    const [importing, setImporting] = useState(false);

    useEffect(() => {
        if (!dialogOpen) return;
        void refreshStorageStatus();
        void db.videos
            .count()
            .then((count) => {
                setVideoCount(count);
                setShowReminder(shouldShowBackupReminder(count));
            })
            .catch(() => {});
    }, [dialogOpen]);

    const handleExport = async () => {
        if (exporting) return;
        setExporting(true);
        try {
            await exportBackupToFile();
            setShowReminder(false);
            showSuccessToast('Backup exported', 'Saved StudyNest JSON backup to your device.');
        } catch (err) {
            showErrorToast(
                'Export failed',
                err instanceof Error ? err.message : 'Could not export local data.',
            );
        } finally {
            setExporting(false);
        }
    };

    const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;

        setImportError(null);
        setReplaceConfirmText('');
        setImportMode('merge');

        const result = await parseBackupFile(file);
        if (!result.ok) {
            setPendingBackup(null);
            setImportError(result.error);
            return;
        }
        setPendingBackup({ data: result.backup, preview: result.preview });
    };

    const handleConfirmImport = async () => {
        if (!pendingBackup || importing) return;
        if (importMode === 'replace' && replaceConfirmText.trim().toUpperCase() !== 'REPLACE') {
            return;
        }
        setImporting(true);
        try {
            await importBackup(pendingBackup.data, importMode);
            setPendingBackup(null);
            setReplaceConfirmText('');
            showSuccessToast(
                'Backup imported',
                importMode === 'merge'
                    ? 'Merged backup records without deleting existing data.'
                    : 'Replaced local data from backup.',
            );
            const nextCount = await db.videos.count().catch(() => videoCount);
            setVideoCount(nextCount);
        } catch (err) {
            showErrorToast(
                'Import failed',
                err instanceof Error ? err.message : 'Local data was left untouched.',
            );
        } finally {
            setImporting(false);
        }
    };

    const handleRepair = async () => {
        if (repairing) return;
        setRepairing(true);
        try {
            const r = await repairDatabaseData();
            const totalFixed =
                r.repairedVideos +
                r.repairedSessions +
                r.repairedNotes +
                r.removedOrphanNotes +
                r.removedOrphanSessions +
                r.removedOrphanEvents;
            const summary =
                totalFixed === 0
                    ? 'No corrupted rows or orphan records found.'
                    : `Fixed ${r.repairedVideos + r.repairedSessions + r.repairedNotes} malformed row(s) and removed ${r.removedOrphanNotes} orphan note(s), ${r.removedOrphanSessions} orphan session(s), ${r.removedOrphanEvents} orphan event(s).`;
            setRepairSummary(summary);
            showSuccessToast('Data check complete', summary);
        } catch (err) {
            showErrorToast(
                'Repair failed',
                err instanceof Error ? err.message : 'Could not inspect database.',
            );
        } finally {
            setRepairing(false);
        }
    };

    const storageStatusText =
        dbHealth.storagePersisted === true
            ? 'Storage: protected'
            : dbHealth.storagePersisted === false
              ? 'Storage: may be cleared by the browser'
              : 'Storage status: checking...';

    const usageText =
        dbHealth.usageBytes !== null && dbHealth.quotaBytes !== null && dbHealth.quotaBytes > 0
            ? `${formatBytes(dbHealth.usageBytes)} used of ${formatBytes(dbHealth.quotaBytes)}`
            : dbHealth.usageBytes !== null
              ? `${formatBytes(dbHealth.usageBytes)} used`
              : null;

    const lastBackup = getLastBackupTimestamp();

    return (
        <Box mb={5}>
            <Text fontSize="sm" color="var(--text-secondary)" mb={1.5}>
                Data &amp; Backup
            </Text>

            <Flex
                align="center"
                justify="space-between"
                gap={2}
                p={2.5}
                mb={3}
                bg="var(--bg-tertiary)"
                borderWidth="1px"
                borderColor="var(--border-color)"
                borderRadius="md"
                wrap="wrap"
            >
                <Flex align="center" gap={2}>
                    {dbHealth.storagePersisted ? (
                        <ShieldCheck size={14} color="var(--green)" aria-hidden="true" />
                    ) : (
                        <HardDrive size={14} color="var(--text-secondary)" aria-hidden="true" />
                    )}
                    <Text fontSize="xs" color="var(--text-primary)">
                        {storageStatusText}
                    </Text>
                </Flex>
                {usageText && (
                    <Text fontSize="xs" color="var(--text-secondary)" fontFamily="mono">
                        {usageText}
                    </Text>
                )}
            </Flex>

            {showReminder && (
                <Flex
                    align="center"
                    justify="space-between"
                    gap={2}
                    p={2.5}
                    mb={3}
                    bg="rgba(245, 158, 11, 0.1)"
                    borderWidth="1px"
                    borderColor="rgba(245, 158, 11, 0.3)"
                    borderRadius="md"
                >
                    <Text fontSize="xs" color="#fde68a">
                        {lastBackup === null
                            ? `You have ${videoCount} videos and haven't exported a backup yet.`
                            : 'Over 30 days since your last backup. Export a copy to stay safe.'}
                    </Text>
                    <Button
                        type="button"
                        size="2xs"
                        variant="ghost"
                        color="#fde68a"
                        aria-label="Dismiss backup reminder"
                        onClick={() => {
                            dismissBackupReminder();
                            setShowReminder(false);
                        }}
                    >
                        <X size={12} />
                    </Button>
                </Flex>
            )}

            <Flex gap={2} wrap="wrap" mb={2}>
                <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    borderColor="var(--border-color)"
                    color="var(--text-primary)"
                    _hover={{ bg: 'var(--bg-hover)' }}
                    loading={exporting}
                    onClick={() => void handleExport()}
                    px={3}
                    gap={1.5}
                >
                    <Download size={13} />
                    Export backup
                </Button>
                <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    borderColor="var(--border-color)"
                    color="var(--text-primary)"
                    _hover={{ bg: 'var(--bg-hover)' }}
                    onClick={() => fileInputRef.current?.click()}
                    px={3}
                    gap={1.5}
                >
                    <Upload size={13} />
                    Import backup
                </Button>
                <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    borderColor="var(--border-color)"
                    color="var(--text-primary)"
                    _hover={{ bg: 'var(--bg-hover)' }}
                    loading={repairing}
                    onClick={() => void handleRepair()}
                    px={3}
                    gap={1.5}
                >
                    <Wrench size={13} />
                    Repair data
                </Button>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    style={{ display: 'none' }}
                    aria-label="Select StudyNest backup JSON file"
                    onChange={(e) => void handleFileSelected(e)}
                />
            </Flex>

            {repairSummary && (
                <Text fontSize="xs" color="var(--text-secondary)" mt={1}>
                    {repairSummary}
                </Text>
            )}

            {importError && (
                <Text fontSize="xs" color="#fca5a5" mt={2} role="alert">
                    {importError}
                </Text>
            )}

            {pendingBackup && (
                <Box
                    mt={3}
                    p={3}
                    bg="var(--bg-tertiary)"
                    borderWidth="1px"
                    borderColor="var(--border-color)"
                    borderRadius="md"
                >
                    <Text fontSize="xs" fontWeight="600" color="var(--text-primary)" mb={1}>
                        Backup preview (schema v{pendingBackup.preview.schemaVersion})
                    </Text>
                    <Text fontSize="xs" color="var(--text-secondary)" mb={3}>
                        {pendingBackup.preview.videoCount} videos, {pendingBackup.preview.noteCount} notes,{' '}
                        {formatDurationHuman(pendingBackup.preview.totalFocusedSeconds)} of history
                    </Text>

                    <Flex gap={2} mb={3} wrap="wrap">
                        <Button
                            type="button"
                            size="xs"
                            borderRadius="full"
                            px={3}
                            bg={importMode === 'merge' ? 'var(--accent)' : 'var(--bg-secondary)'}
                            color={importMode === 'merge' ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                            borderWidth="1px"
                            borderColor={importMode === 'merge' ? 'var(--accent)' : 'var(--border-color)'}
                            onClick={() => setImportMode('merge')}
                        >
                            Merge (recommended)
                        </Button>
                        <Button
                            type="button"
                            size="xs"
                            borderRadius="full"
                            px={3}
                            bg={importMode === 'replace' ? '#ef4444' : 'var(--bg-secondary)'}
                            color={importMode === 'replace' ? 'white' : 'var(--text-secondary)'}
                            borderWidth="1px"
                            borderColor={importMode === 'replace' ? '#ef4444' : 'var(--border-color)'}
                            onClick={() => setImportMode('replace')}
                        >
                            Replace all
                        </Button>
                    </Flex>

                    {importMode === 'replace' && (
                        <Box mb={3}>
                            <Text fontSize="xs" color="#fca5a5" mb={1.5}>
                                Replace permanently overwrites all existing local videos, notes, and history. Type <strong>REPLACE</strong> to continue:
                            </Text>
                            <Input
                                size="xs"
                                value={replaceConfirmText}
                                onChange={(e) => setReplaceConfirmText(e.target.value)}
                                placeholder="Type REPLACE"
                                bg="var(--bg-secondary)"
                                borderColor="var(--border-color)"
                                color="var(--text-primary)"
                            />
                        </Box>
                    )}

                    <Flex gap={2}>
                        <Button
                            type="button"
                            size="xs"
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            disabled={
                                importing ||
                                (importMode === 'replace' &&
                                    replaceConfirmText.trim().toUpperCase() !== 'REPLACE')
                            }
                            loading={importing}
                            onClick={() => void handleConfirmImport()}
                            px={3}
                        >
                            {importMode === 'merge' ? 'Merge backup' : 'Replace local data'}
                        </Button>
                        <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            color="var(--text-secondary)"
                            onClick={() => {
                                setPendingBackup(null);
                                setReplaceConfirmText('');
                            }}
                        >
                            Cancel
                        </Button>
                    </Flex>
                </Box>
            )}
        </Box>
    );
}
