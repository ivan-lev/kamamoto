import type { File } from '@/types/file';
import { checkResponseStatus } from '@/utils/api/api.common';
import { PATHS } from '@/variables/variables';

const { BASE_API_URL, LETTERS } = PATHS;

async function getLetters(token?: string): Promise<File[]> {
	const response = await fetch(`${BASE_API_URL}/${LETTERS}/`, {
		method: 'GET',
		headers: token
			? { Authorization: `Bearer ${token}` }
			: {},
	});
	return checkResponseStatus(response);
}

async function createLetter(token: string, letter: File): Promise<File> {
	const response = await fetch(`${BASE_API_URL}/${LETTERS}/`, {
		method: 'POST',
		headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
		body: JSON.stringify(letter),
	});
	return checkResponseStatus(response);
}

async function updateLetter(token: string, letter: File): Promise<File> {
	const response = await fetch(`${BASE_API_URL}/${LETTERS}/${letter.id}`, {
		method: 'PATCH',
		headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
		body: JSON.stringify(letter),
	});
	return checkResponseStatus(response);
}

async function deleteLetter(token: string, id: number): Promise<Pick<File, 'id'>> {
	const response = await fetch(`${BASE_API_URL}/${LETTERS}/${id}`, {
		method: 'DELETE',
		headers: { Authorization: `Bearer ${token}` },
	});
	return checkResponseStatus(response);
}

export const letters = {
	getLetters,
	createLetter,
	updateLetter,
	deleteLetter,
};
