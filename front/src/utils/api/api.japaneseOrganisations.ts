import type { JapaneseOrganisation, JapaneseOrganisationSection } from '@/types/japaneseOrganisation';
import { checkResponseStatus } from '@/utils/api/api.common';
import { PATHS } from '../../variables/variables';

const { BASE_API_URL } = PATHS;

// Разделы «Полезное» (выставки и сообщества) устроены одинаково, отличается только путь:
// /api/japanese-exhibitions, /api/japanese-societies
async function getJapaneseOrganisations(section: JapaneseOrganisationSection, token?: string): Promise<JapaneseOrganisation[]> {
	const response = await fetch(`${BASE_API_URL}/${section}/`, {
		method: 'GET',
		headers: token
			? { Authorization: `Bearer ${token}` }
			: {},
	});
	return checkResponseStatus(response);
}

async function createJapaneseOrganisation(token: string, section: JapaneseOrganisationSection, organisation: JapaneseOrganisation): Promise<JapaneseOrganisation> {
	const response = await fetch(`${BASE_API_URL}/${section}/`, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			'Authorization': `Bearer ${token}`,
		},
		body: JSON.stringify(organisation),
	});
	return checkResponseStatus(response);
}

async function updateJapaneseOrganisation(token: string, section: JapaneseOrganisationSection, organisation: JapaneseOrganisation, initialId: string): Promise<JapaneseOrganisation> {
	const response = await fetch(`${BASE_API_URL}/${section}/${initialId}`, {
		method: 'PATCH',
		headers: {
			'Authorization': `Bearer ${token}`,
			'Content-Type': 'application/json',
		},
		body: JSON.stringify(organisation),
	});
	return checkResponseStatus(response);
}

async function deleteJapaneseOrganisation(token: string, section: JapaneseOrganisationSection, id: string): Promise<JapaneseOrganisation> {
	const response = await fetch(`${BASE_API_URL}/${section}/${id}`, {
		method: 'DELETE',
		headers: {
			'Authorization': `Bearer ${token}`,
			'Content-Type': 'application/json',
		},
	});
	return checkResponseStatus(response);
}

export const japaneseOrganisations = {
	getJapaneseOrganisations,
	createJapaneseOrganisation,
	updateJapaneseOrganisation,
	deleteJapaneseOrganisation,
};
