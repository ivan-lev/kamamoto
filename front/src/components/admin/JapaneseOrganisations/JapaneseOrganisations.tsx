import type { RootState } from '@/slices/admin';
import type { JapaneseOrganisation, JapaneseOrganisationSection } from '@/types/japaneseOrganisation';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import JapaneseOrganisationFormView from '@/components/admin/JapaneseOrganisations/JapaneseOrganisationFormView';
import JapaneseOrganisationRow from '@/components/admin/JapaneseOrganisations/JapaneseOrganisationRow';
import Filters from '@/components/admin/shared/Filters/Filters';
import Modal from '@/components/shared/Modal';
import Preloader from '@/components/shared/Preloader/Preloader';
import Seo from '@/components/visitor/Seo/Seo';
import {
	setIsExistingJapaneseOrganisationEdited,
	setJapaneseOrganisations,
	setJapaneseOrganisationToEdit,
} from '@/slices/admin/japaneseOrganisations';
import { defaultJapaneseOrganisation } from '@/types/japaneseOrganisation';
import { api } from '@/utils/api/api';
import { storage } from '@/utils/storage';
import { JAPANESE_ORGANISATIONS } from '@/variables/japaneseOrganisations';
import { STORAGE_KEYS } from '@/variables/variables';

interface Props {
	section: JapaneseOrganisationSection;
}

// Список записей раздела «Полезного» (выставки или сообщества) в админке
export default function JapaneseOrganisations({ section }: Props) {
	const { pageTitle, adminTitle } = JAPANESE_ORGANISATIONS[section];

	const [showPreloader, setShowPreloader] = useState<boolean>(true);
	const [showModal, setShowModal] = useState<boolean>(false);
	const [query, setQuery] = useState<string>('');
	const [onlyShown, setOnlyShown] = useState<boolean>(false);
	const dispatch = useDispatch();
	const organisationsList = useSelector((state: RootState) => state.japaneseOrganisations.list);
	const isExistingOrganisationEdited = useSelector((state: RootState) => state.japaneseOrganisations.isExistingOrganisationEdited);

	const normalizedQuery = query.trim().toLowerCase();
	// фильтры складываются: запись должна совпадать и с чекбоксом, и с поиском
	const organisationsFiltered = organisationsList
		.filter(item => !onlyShown || item.showArticle)
		.filter(item => !normalizedQuery
			|| [item.title, item.id, item.kanji].some(field => (field ?? '').toLowerCase().includes(normalizedQuery)));

	function createNewOrganisation() {
		dispatch(setIsExistingJapaneseOrganisationEdited(false));
		dispatch(setJapaneseOrganisationToEdit({ ...defaultJapaneseOrganisation }));
		setShowModal(true);
	}

	function handleCloseModal() {
		setShowModal(false);
		if (isExistingOrganisationEdited) {
			dispatch(setJapaneseOrganisationToEdit({ ...defaultJapaneseOrganisation }));
			dispatch(setIsExistingJapaneseOrganisationEdited(false));
		}
	}

	useEffect(() => {
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (!token)
			return;

		async function fetchOrganisations(token: string) {
			try {
				const organisations: JapaneseOrganisation[] = await api.japaneseOrganisations.getJapaneseOrganisations(section, token);
				dispatch(setJapaneseOrganisations(organisations));
				setShowPreloader(false);
			}
			catch (error) {
				console.error(error);
			}
		}

		fetchOrganisations(token);
	}, [dispatch, section]);

	return (
		<>
			<Seo title={ pageTitle } />

			{ showPreloader
				? (
					<Preloader />
				)
				: (
					<>
						<h1 className="title title--1">{ adminTitle }</h1>

						<Filters
							query={ query }
							searchPlaceholder="поиск: название, id, иероглифы"
							onQueryChange={ setQuery }
						>
							<label className="filters__checkbox">
								<span className={ `checkbox-label ${onlyShown ? 'checkbox-label--checked' : ''}` }>
									<input
										className="checkbox-input"
										type="checkbox"
										checked={ onlyShown }
										onChange={ e => setOnlyShown(e.target.checked) }
									/>
								</span>
								Показана на сайте
							</label>
						</Filters>

						<div className="table">
							<div className="table__row">
								<span className="table__cell table__cell--span-4">Название</span>
								<span className="table__cell table__cell--span-3">id</span>
								<span className="table__cell table__cell--span-3">Иероглифы</span>
								<span className="table__cell table__cell--centered">На сайте</span>
								<span className="table__cell table__cell--centered"></span>
							</div>
							{ organisationsFiltered.map(item => (
								<JapaneseOrganisationRow
									key={ item.id }
									section={ section }
									organisation={ item }
									setShowModal={ setShowModal }
								/>
							)) }
						</div>

						<Modal showModal={ showModal } closeModal={ () => handleCloseModal() }>
							<JapaneseOrganisationFormView section={ section } />
						</Modal>

						<button className="button admin__create-button" onClick={ () => createNewOrganisation() }>
							Создать
						</button>

						{ organisationsList.length === 0 && (
							<p className="text">Пока нет ни одной записи — создайте первую кнопкой выше.</p>
						) }
					</>
				) }
		</>
	);
}
