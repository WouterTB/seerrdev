import Button from '@app/components/Common/Button';
import Modal from '@app/components/Common/Modal';
import useToasts from '@app/hooks/useToasts';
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

const TorrentPickerModal = ({
  tmdbId,
  movieTitle,
  show,
  onClose,
}: TorrentPickerModalProps) => {
  const [releases, setReleases] = useState<RadarrRelease[]>([]);
  const [loading, setLoading] = useState(false);
  const [grabbingGuid, setGrabbingGuid] = useState<string | null>(null);
  const { addToast } = useToasts();

  useEffect(() => {
    if (!show) return;
    setReleases([]);
    setLoading(true);

    axios
      .get<RadarrRelease[]>(`/api/v1/movie/${tmdbId}/torrents`)
      .then((res) => setReleases(res.data))
      .catch(() => {
        addToast('Failed to load torrents from Radarr.', {
          appearance: 'error',
          autoDismiss: true,
        });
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
        dialogClass="sm:max-w-5xl"
      >
        {releases.length === 0 ? (
          <p className="py-4 text-center text-gray-400">
            No releases found in Radarr.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-300">
              <thead>
                <tr className="border-b border-gray-700 text-xs uppercase text-gray-500">
                  <th className="pb-2 pr-4">Name</th>
                  <th className="pb-2 pr-4 text-right">Size</th>
                  <th className="pb-2 pr-4 text-right">Seeds</th>
                  <th className="pb-2 pr-4 text-right">Peers</th>
                  <th className="pb-2 pr-4">Quality</th>
                  <th className="pb-2 pr-4">Indexer</th>
                  <th className="pb-2" />
                </tr>
              </thead>
              <tbody>
                {releases.map((release) => (
                  <tr
                    key={release.guid}
                    className="border-b border-gray-700/50 hover:bg-gray-700/30"
                  >
                    <td
                      className="max-w-xs truncate py-2 pr-4 font-medium"
                      title={release.title}
                    >
                      {release.title}
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums">
                      {(release.size / 1e9).toFixed(2)} GB
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums text-green-400">
                      {release.seeders ?? '—'}
                    </td>
                    <td className="py-2 pr-4 text-right tabular-nums text-yellow-400">
                      {release.leechers ?? '—'}
                    </td>
                    <td className="py-2 pr-4">
                      {release.quality?.quality?.name ?? '—'}
                    </td>
                    <td className="py-2 pr-4 text-gray-400">
                      {release.indexer}
                    </td>
                    <td className="py-2">
                      <Button
                        buttonType="primary"
                        buttonSize="sm"
                        disabled={grabbingGuid !== null}
                        onClick={() => handleGrab(release)}
                      >
                        {grabbingGuid === release.guid ? 'Grabbing…' : 'Grab'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Modal>
    </Transition>
  );
};

export default TorrentPickerModal;
