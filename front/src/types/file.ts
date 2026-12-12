export interface File {
	id: number;
	name: string;
	thumbnail: string;
	description: string;
	isActive: boolean;
}

export type FileSection = 'downloads' | 'documents';

export interface DownloadFile extends File {
	section: FileSection;
}
