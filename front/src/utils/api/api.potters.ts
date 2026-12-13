import type { DisplayListItem } from '@/types/displayListType';
import type { Potter, PotterArticle } from '@/types/potter';
import { checkResponseStatus } from '@/utils/api/api.common';
import { PATHS } from '../../variables/variables';

const {
	BASE_API_URL,
	POTTERS,
} = PATHS;

async function getPotters(token: string): Promise<Potter[]> {
	const response = await fetch(`${BASE_API_URL}/${POTTERS}/`, {
		method: 'GET',
		headers: { Authorization: `Bearer ${token}` },
	});
	return checkResponseStatus(response);
}

async function getPotterById(id: string): Promise<PotterArticle> {
	const response = await fetch(`${BASE_API_URL}/${POTTERS}/${id}`, {
		method: 'GET',
	});
	return checkResponseStatus(response);
}

async function getLNTPotters(): Promise<DisplayListItem[]> {
	const response = await fetch(`${BASE_API_URL}/${POTTERS}/lnt`, {
		method: 'GET',
	});
	return checkResponseStatus(response);
}

async function createPotter(token: string, potter: Potter): Promise<Potter> {
	const response = await fetch(`${BASE_API_URL}/${POTTERS}/`, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			'Authorization': `Bearer ${token}`,
		},
		body: JSON.stringify(potter),
	});
	return checkResponseStatus(response);
}

async function updatePotter(token: string, potter: Potter): Promise<Potter> {
	const response = await fetch(`${BASE_API_URL}/${POTTERS}/${potter.id}`, {
		method: 'PATCH',
		headers: {
			'Authorization': `Bearer ${token}`,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify(potter),
	});
	return checkResponseStatus(response);
}

async function deletePotter(token: string, id: string): Promise<Potter> {
	const response = await fetch(`${BASE_API_URL}/${POTTERS}/${id}`, {
		method: 'DELETE',
		headers: {
			'Authorization': `Bearer ${token}`,
			'Content-Type': 'application/json',
		},
	});
	return checkResponseStatus(response);
}

export const potters = {
	getPotters,
	getLNTPotters,
	getPotterById,
	createPotter,
	updatePotter,
	deletePotter,
};
