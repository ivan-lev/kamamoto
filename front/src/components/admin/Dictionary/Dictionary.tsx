import type { RootState } from '@/slices/admin/index';
import type { Term } from '@/types/term';
import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import DictionaryForm from '@/components/admin/Dictionary/DictionaryForm';
import Filters from '@/components/admin/shared/Filters/Filters';
import Modal from '@/components/shared/Modal';
import Preloader from '@/components/shared/Preloader/Preloader';
import Seo from '@/components/visitor/Seo/Seo';
import { clearTermForm, setIsExistingTermEdited, setTerms, setTermToEdit } from '@/slices/admin/dictionary';
import { api } from '@/utils/api/api';
import { storage } from '@/utils/storage';
import { STORAGE_KEYS } from '@/variables/variables';

export default function Dictionary() {
	const dispatch = useDispatch();
	const [showPreloader, setShowPreloader] = useState<boolean>(true);
	const [showModal, setShowModal] = useState<boolean>(false);
	const [query, setQuery] = useState<string>('');
	const [onlyWithoutImage, setOnlyWithoutImage] = useState<boolean>(false);
	const terms = useSelector((state: RootState) => state.dictionary.terms);

	const normalizedQuery = query.trim().toLowerCase();
	// фильтры складываются: термин должен совпадать и с чекбоксом, и с поиском
	const termsFiltered = terms
		// image в схеме необязательный, а бэк отдаёт термины через lean() — дефолты не подставляются
		.filter(term => !onlyWithoutImage || !term.image)
		.filter((term) => {
			if (normalizedQuery === '')
				return true;

			return [
				term.title,
				term.letter,
				term.id,
				term.romaji,
			]
				.some(field => (field ?? '').toLowerCase().includes(normalizedQuery))
				|| (term.kanji ?? '').includes(query.trim());
		});

	function openEmptyTermForm() {
		dispatch(setIsExistingTermEdited(false));
		dispatch(clearTermForm());
		setShowModal(true);
	}

	function handleEditTerm(term: Term) {
		dispatch(setIsExistingTermEdited(true));
		dispatch(setTermToEdit(term));
		setShowModal(true);
	};

	useEffect(() => {
		const token = storage.get<string>(STORAGE_KEYS.TOKEN);
		if (!token)
			return;

		async function fetchTerms(token: string) {
			try {
				const sections = await api.terms.getTerms(token);
				dispatch(setTerms(sections.flatMap(section => section.terms)));
				setShowPreloader(false);
			}
			catch (error) {
				console.error(error);
			}
		}

		fetchTerms(token);
	}, [dispatch]);

	return (
		<>
			<Seo title="Камамото: словарь" />

			{ showPreloader
				? (
					<Preloader />
				)
				: (
					<>
						<h1 className="title title--1">Словарь</h1>

						<Filters
							query={ query }
							searchPlaceholder="поиск: название, id, ромадзи, кандзи"
							onQueryChange={ setQuery }
						>
							<label className="filters__checkbox">
								<span className={ `checkbox-label ${onlyWithoutImage ? 'checkbox-label--checked' : ''}` }>
									<input
										className="checkbox-input"
										type="checkbox"
										checked={ onlyWithoutImage }
										onChange={ e => setOnlyWithoutImage(e.target.checked) }
									/>
								</span>
								Без изображения
							</label>
						</Filters>

						<div className="table">
							<div className="table__row">
								<span className="table__cell table__cell--span-3">Заголовок</span>
								<span className="table__cell table__cell--span-2">Id</span>
								<span className="table__cell table__cell--span-2">Буква</span>
								<span className="table__cell table__cell--span-4">Файл изображения</span>
								<span className="table__cell table__cell--centered"></span>
							</div>

							{ termsFiltered.map((term) => {
								const { id, title, letter, image } = term;
								return (
									<div key={ id } className="table__row">
										<span className="table__cell table__cell--span-3">{ title }</span>
										<span className="table__cell table__cell--span-2">{ id }</span>
										<span className="table__cell table__cell--span-2">{ letter }</span>
										<span className="table__cell table__cell--span-4">{ image }</span>
										<span className="table__cell table__cell--centered">
											<button
												className="table__button table__button--edit"
												onClick={ () => handleEditTerm(term) }
											>
											</button>
										</span>
									</div>
								);
							}) }
						</div>

						<Modal
							showModal={ showModal }
							closeModal={ () => setShowModal(false) }
						>
							<DictionaryForm closeModal={ () => setShowModal(false) } />
						</Modal>

						<button className="button admin__create-button" onClick={ openEmptyTermForm }>
							Создать
						</button>
					</>
				) }
		</>
	);
}
