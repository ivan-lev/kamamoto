import type { DownloadFile, FileSection } from '@/types/file';
import { checkResponseStatus } from '@/utils/api/api.common';
import { PATHS } from '@/variables/variables';

const { BASE_API_URL, FILES } = PATHS;

async function getFiles(section: FileSection): Promise<DownloadFile[]> {
	const query = new URLSearchParams({ section });
	const response = await fetch(`${BASE_API_URL}/${FILES}/?${query}`);
	return checkResponseStatus(response);
}

export const files = { getFiles };
