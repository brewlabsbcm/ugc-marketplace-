import * as React from 'react';
import {
  ActivityLogIcon, ArchiveIcon, ArrowDownIcon, ArrowLeftIcon, ArrowRightIcon, ArrowUpIcon, ChatBubbleIcon, CheckCircledIcon, CheckIcon,
  ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, Cross2Icon, CrossCircledIcon, DashboardIcon, DotFilledIcon, DownloadIcon,
  EnvelopeClosedIcon, ExclamationTriangleIcon, ExternalLinkIcon, EyeClosedIcon, EyeOpenIcon, FileTextIcon, GlobeIcon,
  InfoCircledIcon, LockClosedIcon, MagnifyingGlassIcon, MoonIcon, PaperPlaneIcon, PauseIcon, Pencil1Icon, PersonIcon, PlayIcon,
  PlusIcon, ReloadIcon, SpeakerLoudIcon, SpeakerOffIcon, StarIcon, SunIcon, TrashIcon, UploadIcon, VideoIcon,
} from '@radix-ui/react-icons';

/**
 * The one place panel screens get icons from, and every one is a Radix Icon
 * (the shadcn icon library for this project). Names keep what the screens
 * already call them, so a screen's code does not change when its icon does.
 * Radix has no exact match for a few: those use the nearest one and are
 * listed in docs/BUILD_DECISIONS.md. `size` is the width and height in px;
 * `strokeWidth` is accepted and ignored (Radix icons are filled glyphs).
 */
export type IconProps = Omit<React.SVGProps<SVGSVGElement>, 'ref'> & { size?: number | string; strokeWidth?: number | string };
export type Icon = React.ComponentType<IconProps>;

function wrap(Base: React.ComponentType<Omit<React.SVGProps<SVGSVGElement>, 'children' | 'ref'>>): Icon {
  function RadixIcon({ size, strokeWidth: _strokeWidth, ...rest }: IconProps) {
    void _strokeWidth;
    const dimensions = size === undefined ? {} : { width: size, height: size };
    return <Base aria-hidden={rest['aria-label'] || rest['aria-labelledby'] ? undefined : 'true'} {...dimensions} {...rest} />;
  }
  return RadixIcon;
}

export const Activity = wrap(ActivityLogIcon);
export const AlertTriangle = wrap(ExclamationTriangleIcon);
export const ArrowDown = wrap(ArrowDownIcon);
export const ArrowLeft = wrap(ArrowLeftIcon);
export const ArrowRight = wrap(ArrowRightIcon);
export const ArrowUp = wrap(ArrowUpIcon);
export const BadgeCheck = wrap(CheckCircledIcon);
export const BadgeIndianRupee = wrap(DotFilledIcon);
export const Check = wrap(CheckIcon);
export const CheckCircle2 = wrap(CheckCircledIcon);
export const ChevronDown = wrap(ChevronDownIcon);
export const ChevronLeft = wrap(ChevronLeftIcon);
export const ChevronRight = wrap(ChevronRightIcon);
export const CircleAlert = wrap(InfoCircledIcon);
export const Compass = wrap(GlobeIcon);
export const Download = wrap(DownloadIcon);
export const ExternalLink = wrap(ExternalLinkIcon);
export const Eye = wrap(EyeOpenIcon);
export const EyeOff = wrap(EyeClosedIcon);
export const FileSignature = wrap(FileTextIcon);
export const FileText = wrap(FileTextIcon);
export const LayoutGrid = wrap(DashboardIcon);
export const Lock = wrap(LockClosedIcon);
export const Mail = wrap(EnvelopeClosedIcon);
export const MessageSquareText = wrap(ChatBubbleIcon);
export const Moon = wrap(MoonIcon);
export const Package = wrap(ArchiveIcon);
export const PartyPopper = wrap(StarIcon);
export const Pause = wrap(PauseIcon);
export const Pencil = wrap(Pencil1Icon);
export const Play = wrap(PlayIcon);
export const Plus = wrap(PlusIcon);
export const RefreshCw = wrap(ReloadIcon);
export const Search = wrap(MagnifyingGlassIcon);
export const Send = wrap(PaperPlaneIcon);
export const ShieldCheck = wrap(CheckCircledIcon);
export const Sun = wrap(SunIcon);
export const Trash2 = wrap(TrashIcon);
export const Upload = wrap(UploadIcon);
export const UserCheck = wrap(PersonIcon);
export const Video = wrap(VideoIcon);
export const VolumeX = wrap(SpeakerOffIcon);
export const Volume2 = wrap(SpeakerLoudIcon);
export const WifiOff = wrap(CrossCircledIcon);
export const X = wrap(Cross2Icon);
