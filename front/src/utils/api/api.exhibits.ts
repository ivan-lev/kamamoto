import type { ExhibitAdmin, ExhibitVisitor } from '@/types/exhibitType';
import { checkResponseStatus } from '@/utils/api/api.common';
import { PATHS } from '@/variables/variables';

const { BASE_API_URL, EXHIBITS } = PATHS;

// все лоты, включая неактивные, — бэк отдаёт только с токеном
async function getExhibits(token: string): Promise<ExhibitAdmin[]> {
	const response = await fetch(`${BASE_API_URL}/${EXHIBITS}/`, {
		method: 'GET',
		headers: { Authorization: `Bearer ${token}` },
	});
	return checkResponseStatus(response);
}

async function getExhibitById(id: string): Promise<ExhibitVisitor> {
	const response = await fetch(`${BASE_API_URL}/${EXHIBITS}/${id}`, {
		method: 'GET',
	});
	return checkResponseStatus(response);
}

async function createExhibit(token: string, exhibit: ExhibitAdmin): Promise<ExhibitAdmin> {
	const category = exhibit.category?.name ?? '';
	const style = exhibit.style?.name ?? '';
	const potter = exhibit.potter?.id ?? '';
	const response = await fetch(`${BASE_API_URL}/${EXHIBITS}/`, {
		method: 'POST',
		headers: {
			'Authorization': `Bearer ${token}`,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({ ...exhibit, category, style, potter }),
	});
	return checkResponseStatus(response);
}

async function updateExhibit(token: string, exhibit: ExhibitAdmin): Promise<ExhibitAdmin> {
	const category = exhibit.category?.name ?? '';
	const style = exhibit.style?.name ?? '';
	const potter = exhibit.potter?.id ?? '';
	const response = await fetch(`${BASE_API_URL}/${EXHIBITS}/${exhibit.id}`, {
		method: 'PATCH',
		headers: {
			'Authorization': `Bearer ${token}`,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({ ...exhibit, category, style, potter }),
	});
	return checkResponseStatus(response);
}

async function toggleExhibitActiveState(token: string, exhibit: ExhibitAdmin): Promise<ExhibitAdmin> {
	const category = exhibit.category?.name ?? '';
	const style = exhibit.style?.name ?? '';
	const potter = exhibit.potter?.id ?? '';
	const response = await fetch(`${BASE_API_URL}/${EXHIBITS}/${exhibit.id}`, {
		method: 'PATCH',
		headers: {
			'Authorization': `Bearer ${token}`,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify({ ...exhibit, category, style, potter }),
	});
	return checkResponseStatus(response);
}

async function deleteExhibit(token: string, id: number): Promise<Pick<ExhibitAdmin, 'id'>> {
	const response = await fetch(`${BASE_API_URL}/${EXHIBITS}/${id}`, {
		method: 'DELETE',
		headers: {
			'Authorization': `Bearer ${token}`,
			'Content-Type': 'application/json',
		},
	});
	return checkResponseStatus(response);
}

export const exhibits = {
	getExhibitById,
	getExhibits,
	createExhibit,
	updateExhibit,
	deleteExhibit,
	toggleExhibitActiveState,
};
