import Button from '@app/components/Common/Button';
import Modal from '@app/components/Common/Modal';
import Tooltip from '@app/components/Common/Tooltip';
import useToasts from '@app/hooks/useToasts';
import {
  ExclamationTriangleIcon,
  XCircleIcon,
} from '@heroicons/react/24/outline';
import type { RadarrRelease } from '@server/api/servarr/radarr';
import { Transition } from '@headlessui/react';
import axios from 'axios';
import { useEffect, useState } from 'react';

interface TorrentPickerModalProps {
  tmdbId: number;
  movieTitle: string;
  show: boolean;
  onClose: () => void;
}

type SortKey = 'releaseWeight' | 'seeders' | 'size' | 'age' | 'quality';

const formatSize = (bytes: number) => {
  if (bytes < 1e9) return `${(bytes / 1e6).toFixed(0)} MB`;
  return `${(bytes / 1e9).toFixed(2)} GB`;
};

const formatAge = (release: RadarrRelease) => {
  const minutes = release.ageMinutes ?? release.age * 24 * 60;
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const hours = release.ageHours ?? minutes / 60;
  if (hours < 24) return `${Math.round(hours)}h`;
  const days = release.age;
  if (days < 30) return `${Math.round(days)}d`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${Math.round(days / 365)}y`;
};

const TorrentPickerModal = ({
  tmdbId,
  movieTitle,
  show,
  onClose,
}: TorrentPickerModalProps) => {
  const [releases, setReleases] = useState<RadarrRelease[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [grabbingGuid, setGrabbingGuid] = useState<string | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('releaseWeight');
  const [showRejected, setShowRejected] = useState(false);
  const { addToast } = useToasts();

  useEffect(() => {
    if (!show) return;
    setReleases([]);
    setErrorMessage(null);
    setLoading(true);

    axios
      .get<RadarrRelease[]>(`/api/v1/movie/${tmdbId}/torrents`)
      .then((res) => setReleases(res.data))
      .catch((err) => {
        const message =
          err?.response?.data?.message ?? 'Failed to load torrents from Radarr.';
        setErrorMessage(message);
      })
      .finally(() => setLoading(false));
  }, [show, tmdbId]);

  const handleGrab = async (release: RadarrRelease) => {
    setGrabbingGuid(release.guid);
    try {
      await axios.post(`/api/v1/movie/${tmdbId}/torrents`, {
        guid: release.guid,
        indexerId: release.indexerId,
      });
      addToast(
        <span>
          Download started: <strong>{release.title}</strong>
        </span>,
        { appearance: 'success', autoDismiss: true }
      );
      onClose();
    } catch {
      addToast('Failed to grab release. Check Radarr logs.', {
        appearance: 'error',
        autoDismiss: true,
      });
    } finally {
      setGrabbingGuid(null);
    }
  };

  const visibleReleases = releases
    .filter((r) => showRejected || !r.rejected)
    .slice()
    .sort((a, b) => {
      switch (sortKey) {
        case 'seeders':
          return (
            (b.seeders ?? 0) * 1_000_000 +
            (b.leechers ?? 0) -
            ((a.seeders ?? 0) * 1_000_000 + (a.leechers ?? 0))
          );
        case 'size':
          return b.size - a.size;
        case 'age':
          return a.age - b.age;
        case 'quality':
          return (b.qualityWeight ?? 0) - (a.qualityWeight ?? 0);
        case 'releaseWeight':
        default:
          return (a.releaseWeight ?? 0) - (b.releaseWeight ?? 0);
      }
    });

  const rejectedCount = releases.filter((r) => r.rejected).length;

  const SortHeader = ({
    label,
    sortValue,
    align = 'left',
  }: {
    label: string;
    sortValue: SortKey;
    align?: 'left' | 'right';
  }) => (
    <th className={`pb-2 pr-4 ${align === 'right' ? 'text-right' : ''}`}>
      <button
        type="button"
        className={`uppercase ${
          sortKey === sortValue ? 'text-indigo-400' : 'text-gray-500'
        } hover:text-gray-300`}
        onClick={() => setSortKey(sortValue)}
      >
        {label}
        {sortKey === sortValue && ' ↓'}
      </button>
    </th>
  );

  return (
    <Transition
      as="div"
      enter="transition-opacity duration-300"
      enterFrom="opacity-0"
      enterTo="opacity-100"
      leave="transition-opacity duration-300"
      leaveFrom="opacity-100"
      leaveTo="opacity-0"
      show={show}
    >
      <Modal
        title="Pick Torrent"
        subTitle={movieTitle}
        onCancel={onClose}
        cancelText="Close"
        loading={loading}
        backgroundClickable
        dialogClass="sm:max-w-6xl"
      >
        {errorMessage ? (
          <div className="flex items-center gap-2 rounded border border-red-700/50 bg-red-900/30 p-4 text-red-200">
            <ExclamationTriangleIcon className="h-5 w-5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        ) : releases.length === 0 ? (
          <p className="py-4 text-center text-gray-400">
            No releases found in Radarr. Make sure the movie is added to Radarr
            and Prowlarr has working indexers.
          </p>
        ) : (
          <>
            {rejectedCount > 0 && (
              <div className="mb-3 flex items-center justify-between text-xs">
                <span className="text-gray-400">
                  {visibleReleases.length} of {releases.length} releases shown
                  {rejectedCount > 0 && ` (${rejectedCount} rejected)`}
                </span>
                <button
                  type="button"
                  className="text-indigo-400 hover:underline"
                  onClick={() => setShowRejected((v) => !v)}
                >
                  {showRejected ? 'Hide rejected' : 'Show rejected'}
                </button>
              </div>
            )}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-gray-300">
                <thead>
                  <tr className="border-b border-gray-700 text-xs">
                    <th className="pb-2 pr-2 text-center text-gray-500">
                      <span className="uppercase">⚑</span>
                    </th>
                    <SortHeader label="Title" sortValue="releaseWeight" />
                    <SortHeader label="Indexer" sortValue="releaseWeight" />
                    <SortHeader label="Age" sortValue="age" align="right" />
                    <SortHeader label="Size" sortValue="size" align="right" />
                    <SortHeader
                      label="Seeds/Peers"
                      sortValue="seeders"
                      align="right"
                    />
                    <SortHeader label="Quality" sortValue="quality" />
                    <th className="pb-2" />
                  </tr>
                </thead>
                <tbody>
                  {visibleReleases.map((release) => {
                    const rowClass = release.rejected
                      ? 'opacity-50'
                      : 'hover:bg-gray-700/30';
                    return (
                      <tr
                        key={`${release.indexerId}-${release.guid}`}
                        className={`border-b border-gray-700/50 ${rowClass}`}
                      >
                        <td className="py-2 pr-2 text-center">
                          {release.rejected ? (
                            <Tooltip
                              content={
                                <div className="max-w-xs space-y-1">
                                  <div className="font-semibold text-red-300">
                                    Rejected by Radarr
                                  </div>
                                  {release.rejections.map((r, i) => (
                                    <div key={i}>• {r}</div>
                                  ))}
                                </div>
                              }
                            >
                              <XCircleIcon className="mx-auto h-5 w-5 text-red-500" />
                            </Tooltip>
                          ) : release.downloadAllowed === false ? (
                            <Tooltip content="Radarr flagged this release as risky">
                              <ExclamationTriangleIcon className="mx-auto h-5 w-5 text-yellow-400" />
                            </Tooltip>
                          ) : (
                            <span className="text-gray-600">
                              {release.protocol === 'usenet' ? '◇' : '⇅'}
                            </span>
                          )}
                        </td>
                        <td
                          className="max-w-md truncate py-2 pr-4 font-medium"
                          title={release.title}
                        >
                          {release.title}
                          {release.releaseGroup && (
                            <span className="ml-2 text-xs text-gray-500">
                              [{release.releaseGroup}]
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-4 text-gray-400">
                          {release.indexer}
                        </td>
                        <td className="py-2 pr-4 text-right tabular-nums text-gray-400">
                          {formatAge(release)}
                        </td>
                        <td className="py-2 pr-4 text-right tabular-nums">
                          {formatSize(release.size)}
                        </td>
                        <td className="py-2 pr-4 text-right tabular-nums">
                          {release.protocol === 'usenet' ? (
                            <span className="text-gray-500">—</span>
                          ) : (
                            <>
                              <span className="text-green-400">
                                {release.seeders ?? 0}
                              </span>
                              <span className="text-gray-500"> / </span>
                              <span className="text-yellow-400">
                                {release.leechers ?? 0}
                              </span>
                            </>
                          )}
                        </td>
                        <td className="py-2 pr-4">
                          {release.quality?.quality?.name ?? '—'}
                        </td>
                        <td className="py-2">
                          <Button
                            buttonType={
                              release.rejected ? 'warning' : 'primary'
                            }
                            buttonSize="sm"
                            disabled={grabbingGuid !== null}
                            onClick={() => handleGrab(release)}
                          >
                            {grabbingGuid === release.guid
                              ? 'Grabbing…'
                              : release.rejected
                                ? 'Force Grab'
                                : 'Grab'}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Modal>
    </Transition>
  );
};

export default TorrentPickerModal;
