import type { JapaneseOrganisation } from '@/types/japaneseOrganisation';
import { createSlice } from '@reduxjs/toolkit';
import { defaultJapaneseOrganisation } from '@/types/japaneseOrganisation';

// Состояние для обеих секций «Полезного» (выставки и сообщества):
// сущности устроены одинаково, различается только endpoint
interface JapaneseOrganisationsState {
	list: JapaneseOrganisation[];
	organisationToEdit: JapaneseOrganisation;
	isExistingOrganisationEdited: boolean;
}

function createInitialState(): JapaneseOrganisationsState {
	return {
		list: [],
		organisationToEdit: { ...defaultJapaneseOrganisation },
		isExistingOrganisationEdited: false,
	};
}

const initialState = createInitialState();

const japaneseOrganisations = createSlice({
	name: 'japaneseOrganisations',
	initialState,
	reducers: {
		setJapaneseOrganisations: (state, action: { payload: JapaneseOrganisation[] }) => {
			state.list = [...action.payload];
		},

		setJapaneseOrganisationToEdit: (state, action: { payload: JapaneseOrganisation }) => {
			state.organisationToEdit = { ...action.payload };
		},

		clearJapaneseOrganisationForm: (state) => {
			state.organisationToEdit = { ...defaultJapaneseOrganisation };
		},

		setIsExistingJapaneseOrganisationEdited: (state, action: { payload: boolean }) => {
			state.isExistingOrganisationEdited = action.payload;
		},

		updateJapaneseOrganisation: (state, action: { payload: JapaneseOrganisation }) => {
			state.list = state.list.map(item => item.id !== action.payload.id
				? item
				: action.payload);
		},
	},
});

export const {
	setJapaneseOrganisations,
	setJapaneseOrganisationToEdit,
	clearJapaneseOrganisationForm,
	setIsExistingJapaneseOrganisationEdited,
	updateJapaneseOrganisation,
} = japaneseOrganisations.actions;

export default japaneseOrganisations.reducer;
