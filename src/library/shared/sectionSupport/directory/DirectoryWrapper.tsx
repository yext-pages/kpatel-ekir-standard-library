import React from "react";
import { FieldLabel, PuckComponent, Slot } from "@puckeditor/core";
import {
  backgroundColors,
  entityFieldZodSchema,
  translatableStringZodSchema,
  ThemeColor,
  ThemeOptions,
  msg,
  pt,
  CardContextProvider,
  isDirectoryGrid,
  sortAlphabetically,
  StreamDocument,
  resolveDirectoryListChildren,
  getThemeValue,
  useDocument,
  useTemplateMetadata,
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  YextAutoField,
  createSlottedItemSource,
  resolveComponentData,
  YextComponentConfig,
  type YextCustomFieldRenderProps,
  type YextFieldDefinition,
  YextFields,
} from "@yext/visual-editor/section-library-support";
import { useTranslation } from "react-i18next";
import { Body } from "../atoms/body.tsx";
import { Heading } from "../atoms/heading.tsx";
import { MaybeLink } from "../atoms/maybeLink.tsx";
import { PageSection } from "../atoms/pageSection.tsx";
import {
  createDefaultLinkOverrideFieldValue,
  defaultDirectoryCardSlotData,
  DirectoryCardProps,
} from "./DirectoryCard.tsx";
import {
  createDirectoryChildReference,
  DirectoryChildrenProvider,
  getSortedDirectoryChildren,
} from "./directoryChildReference.tsx";
import { FaInfoCircle } from "react-icons/fa";
import type { DirectoryListLayout, DirectoryStyles } from "./Directory.tsx";
import {
  ALPHABET,
  getLetterSectionId,
  groupByLetter,
  matchesSearchQuery,
  NON_LETTER_KEY,
} from "./directoryListUtils.ts";
import { z } from "zod";

export type DirectoryGridProps = {
  data: typeof directoryCardsSource.value;
  styles: {
    backgroundColor?: ThemeColor;
  };
  /** @internal */
  manualSlots?: {
    CardSlot: Slot;
  };
  slots: {
    CardSlot: Slot;
  };
};

const DirectoryFieldTooltip = () => {
  const templateMetadata = useTemplateMetadata();
  return (
    <TooltipProvider delayDuration={0}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="ve-flex ve-h-4 ve-w-4 ve-items-center ve-justify-center ve-text-gray-500 hover:ve-text-gray-700"
          >
            <FaInfoCircle className="ve-h-4 ve-w-4" />
          </button>
        </TooltipTrigger>
        <TooltipContent className="ve-max-w-[260px] ve-text-left">
          {pt(
            "linkOverrideDirectoryTooltip",
            "Use a custom URL path for each card's title link. If the value is empty, the generated directory URL will be used.",
            {
              entityType: templateMetadata.entityTypeDisplayName,
            }
          )}
          <TooltipArrow fill="ve-bg-popover" />
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};

const linkOverrideSchema = entityFieldZodSchema(
  translatableStringZodSchema
).extend({
  enabled: z.boolean(),
  normalizeLink: z.boolean(),
});

const linkOverrideField: YextFieldDefinition<
  DirectoryCardProps["data"]["linkOverride"]
> = {
  generation: { schema: linkOverrideSchema.optional() },
  type: "custom",
  render: ({
    value,
    onChange,
  }: YextCustomFieldRenderProps<
    DirectoryCardProps["data"]["linkOverride"]
  >) => {
    const enabled = value?.enabled ?? false;
    const normalizeLink = value?.normalizeLink ?? false;
    const label = pt("fields.overrideLink", "Override Link");

    return (
      <FieldLabel label={label} icon={<DirectoryFieldTooltip />}>
        <div className="ve-flex ve-flex-col ve-gap-3">
          <YextAutoField
            field={{
              type: "radio",
              options: [
                { label: pt("fields.options.yes", "Yes"), value: true },
                { label: pt("fields.options.no", "No"), value: false },
              ],
            }}
            value={enabled}
            onChange={(nextEnabled) =>
              onChange({
                ...createDefaultLinkOverrideFieldValue(),
                ...value,
                enabled: nextEnabled,
              })
            }
          />
          {enabled && (
            <>
              <YextAutoField
                field={{
                  type: "entityField",
                  label: msg("fields.linkPath", "Link Path"),
                  filter: {
                    types: ["type.string"],
                  },
                  showApplyAllOption: true,
                }}
                value={value}
                onChange={(nextValue) =>
                  onChange({
                    ...nextValue,
                    enabled: true,
                  })
                }
              />
              <FieldLabel label={pt("fields.normalizeLink", "Normalize Link")}>
                <YextAutoField
                  field={{
                    type: "radio",
                    options: [
                      { label: pt("fields.options.yes", "Yes"), value: true },
                      { label: pt("fields.options.no", "No"), value: false },
                    ],
                  }}
                  value={normalizeLink}
                  onChange={(nextNormalizeLink) =>
                    onChange({
                      ...value,
                      normalizeLink: nextNormalizeLink,
                    })
                  }
                />
              </FieldLabel>
            </>
          )}
        </div>
      </FieldLabel>
    );
  },
};

const directoryCardsSource = createSlottedItemSource<
  DirectoryCardProps["data"],
  DirectoryCardProps
>({
  label: msg("components.directoryChildren", "Directory Children"),
  itemLabel: "Directory Card",
  cardName: "DirectoryCard",
  defaultItemProps: () =>
    defaultDirectoryCardSlotData("DirectoryCard", 0).props,
  mappingFields: {
    cardTitle: {
      type: "entityField",
      label: msg("fields.name", "Name"),
      filter: {
        types: ["type.string"],
      },
    },
    linkOverride: linkOverrideField,
    showAddress: {
      type: "radio",
      label: msg("fields.showAddress", "Show Address"),
      options: ThemeOptions.SHOW_HIDE,
    },
    showHoursStatus: {
      type: "radio",
      label: msg("fields.showHoursStatus", "Show Hours Status"),
      options: ThemeOptions.SHOW_HIDE,
    },
    showPhoneNumber: {
      type: "radio",
      label: msg("fields.showPhone", "Show Phone"),
      options: ThemeOptions.SHOW_HIDE,
    },
  },
});

// The linked entity slot helper allows field selection and constant values
// however the directory should be locked to the dm_directoryChildren field.
const getNormalizedDirectoryGridData = (
  value: typeof directoryCardsSource.value | undefined
): typeof directoryCardsSource.value => ({
  ...directoryCardsSource.defaultValue,
  ...value,
  field: "dm_directoryChildren",
  constantValueEnabled: false,
  constantValue: [],
  mappings: {
    ...directoryCardsSource.defaultValue.mappings!,
    ...value?.mappings,
    cardTitle: {
      ...directoryCardsSource.defaultValue.mappings!.cardTitle,
      ...value?.mappings?.cardTitle,
      field: value?.mappings?.cardTitle?.field || "name",
    },
    linkOverride: {
      ...createDefaultLinkOverrideFieldValue(),
      ...value?.mappings?.linkOverride,
    },
    showAddress: value?.mappings?.showAddress ?? true,
    showHoursStatus: value?.mappings?.showHoursStatus ?? true,
    showPhoneNumber: value?.mappings?.showPhoneNumber ?? true,
  },
});

type DirectoryListChild = {
  id: string;
  name: string;
  slug: string;
  meta?: {
    entityType?: {
      id: "dm_country" | "dm_region" | "dm_city";
    };
  };
  dm_addressCountryDisplayName?: string;
  dm_addressRegionDisplayName?: string;
  dm_baseEntityCount?: string;
};

const getDirectoryListLabel = (child: DirectoryListChild): string => {
  switch (child?.meta?.entityType?.id) {
    case "dm_country":
      return child.dm_addressCountryDisplayName ?? child.name;
    case "dm_region":
      return child.dm_addressRegionDisplayName ?? child.name;
    default:
      return child.name;
  }
};

export const DirectoryList = ({
  includeCount = false,
  showSearch = false,
  listLayout = "grid",
  streamDocument,
  directoryChildren,
  relativePrefixToRoot,
  backgroundColor,
  linkColor,
  textTransform = "default",
}: {
  streamDocument: StreamDocument;
  includeCount?: boolean;
  showSearch?: boolean;
  listLayout?: DirectoryListLayout;
  directoryChildren: DirectoryListChild[];
  relativePrefixToRoot: string;
  backgroundColor: ThemeColor;
  linkColor?: ThemeColor;
  textTransform?: DirectoryStyles["textTransform"];
}) => {
  const { t } = useTranslation();
  const searchInputId = React.useId();
  const [searchQuery, setSearchQuery] = React.useState("");

  // Keep each child's original sorted index so analytics event names stay
  // stable while the visitor filters the list.
  const sortedItems = React.useMemo(
    () =>
      sortAlphabetically([...directoryChildren], "name").map((child, idx) => ({
        child,
        idx,
        label: getDirectoryListLabel(child),
      })),
    [directoryChildren]
  );
  const visibleItems = React.useMemo(
    () =>
      showSearch
        ? sortedItems.filter((item) =>
            matchesSearchQuery(item.label, searchQuery)
          )
        : sortedItems,
    [showSearch, sortedItems, searchQuery]
  );
  const letterGroups = React.useMemo(
    () =>
      listLayout === "alphabetical"
        ? groupByLetter(visibleItems, (item) => item.label)
        : [],
    [listLayout, visibleItems]
  );

  const linkTextTransformValue = (
    getThemeValue("--textTransform-link-textTransform", streamDocument) ?? ""
  ).toLowerCase();
  const resolvedTextTransform =
    textTransform === "default"
      ? !linkTextTransformValue ||
        linkTextTransformValue === "none" ||
        linkTextTransformValue === "normal"
        ? "capitalize"
        : "var(--textTransform-link-textTransform)"
      : textTransform;

  const renderItem = ({ child, idx, label }: (typeof sortedItems)[number]) => {
    const childSlug = resolveDirectoryListChildren(streamDocument, child);
    return (
      <li key={child.id ?? idx}>
        <MaybeLink
          eventName={`child${idx}`}
          variant="directoryLink"
          color={linkColor}
          href={
            relativePrefixToRoot ? relativePrefixToRoot + childSlug : childSlug
          }
        >
          <Body
            style={{
              textTransform:
                resolvedTextTransform as React.CSSProperties["textTransform"],
            }}
          >
            {label}
            {includeCount && child.dm_baseEntityCount != null
              ? ` (${child.dm_baseEntityCount})`
              : ""}
          </Body>
        </MaybeLink>
      </li>
    );
  };

  const listClassName =
    "grid lg:grid-cols-4 md:grid-cols-3 sm:grid-cols-2 grid-cols-1";
  const availableLetters = new Set(letterGroups.map((group) => group.letter));
  const hasNonLetterGroup = availableLetters.has(NON_LETTER_KEY);

  return (
    <PageSection
      verticalPadding="sm"
      background={backgroundColor}
      className="flex flex-col gap-6"
    >
      {showSearch && (
        <div className="flex flex-col gap-2 w-full md:max-w-md">
          <label
            htmlFor={searchInputId}
            className="font-body-fontFamily text-body-fontSize font-bold"
          >
            {t("directorySearchLabel", "Search by name")}
          </label>
          <input
            id={searchInputId}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("directorySearchPlaceholder", "Enter a name")}
            autoComplete="off"
            className="w-full rounded-md border border-gray-400 bg-white px-4 py-2 font-body-fontFamily text-body-fontSize text-black focus:outline-none focus:ring-2 focus:ring-palette-primary"
          />
        </div>
      )}

      {listLayout === "alphabetical" && sortedItems.length > 0 && (
        <nav aria-label={t("directoryAlphabetNavigation", "Jump to letter")}>
          <ul className="flex flex-wrap gap-x-3 gap-y-2">
            {[...ALPHABET, ...(hasNonLetterGroup ? [NON_LETTER_KEY] : [])].map(
              (letter) => (
                <li key={letter}>
                  {availableLetters.has(letter) ? (
                    <a
                      href={`#${getLetterSectionId(letter)}`}
                      className="font-body-fontFamily text-body-lg-fontSize font-bold underline-offset-4 hover:underline"
                    >
                      {letter}
                    </a>
                  ) : (
                    <span
                      aria-hidden="true"
                      className="font-body-fontFamily text-body-lg-fontSize opacity-40"
                    >
                      {letter}
                    </span>
                  )}
                </li>
              )
            )}
          </ul>
        </nav>
      )}

      {showSearch && visibleItems.length === 0 && (
        <Body role="status">
          {t("directorySearchNoResults", "No results match your search.")}
        </Body>
      )}

      {listLayout === "alphabetical" ? (
        <div className="flex flex-col gap-8">
          {letterGroups.map((group) => (
            <section
              key={group.letter}
              id={getLetterSectionId(group.letter)}
              aria-labelledby={`${getLetterSectionId(group.letter)}-heading`}
              className="scroll-mt-24"
            >
              <Heading
                id={`${getLetterSectionId(group.letter)}-heading`}
                level={3}
                className="mb-3 border-b border-gray-300 pb-2"
              >
                {group.letter}
              </Heading>
              <ul className={listClassName}>{group.items.map(renderItem)}</ul>
            </section>
          ))}
        </div>
      ) : (
        visibleItems.length > 0 && (
          <ul className={listClassName}>{visibleItems.map(renderItem)}</ul>
        )
      )}
    </PageSection>
  );
};

const directoryGridFields: YextFields<DirectoryGridProps> = {
  data: {
    ...directoryCardsSource.field,
    generation: {
      required: false,
      instructions: "Omitted bindings use dm_directoryChildren.",
    },
    disableConstantValueToggle: true,
    fixedRepeatedField: "dm_directoryChildren",
    hideRequirementsTooltip: true,
  },
  styles: {
    type: "object",
    label: msg("fields.styles", "Styles"),
    objectFields: {
      backgroundColor: {
        generation: { required: false },
        type: "basicSelector",
        label: msg("fields.backgroundColor", "Background Color"),
        options: "BACKGROUND_COLOR",
      },
    },
  },
  slots: {
    type: "object",
    objectFields: {
      CardSlot: {
        generation: {
          instructions:
            "Membership and order follow sorted directory children.",
        },
        type: "slot",
        allow: ["DirectoryCard"],
      },
    },
    visible: false,
  },
  manualSlots: {
    generation: { exclude: true },
    type: "object",
    objectFields: {
      CardSlot: { type: "slot", allow: [] },
    },
    visible: false,
  },
};

const DirectoryGridWrapper: PuckComponent<DirectoryGridProps> = (props) => {
  const { styles, slots } = props;
  const streamDocument = useDocument<StreamDocument>();
  const sortedDirectoryChildren = React.useMemo(
    () => getSortedDirectoryChildren(streamDocument.dm_directoryChildren),
    [streamDocument.dm_directoryChildren]
  );

  return (
    <DirectoryChildrenProvider directoryChildren={sortedDirectoryChildren}>
      <CardContextProvider>
        <PageSection
          verticalPadding="sm"
          background={styles.backgroundColor}
          className={"flex min-h-0 min-w-0 mx-auto"}
        >
          <slots.CardSlot
            className="flex min-h-0 min-w-0 mx-auto flex-col sm:grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-8"
            allow={[]}
            style={{ height: "auto" }}
          />
        </PageSection>
      </CardContextProvider>
    </DirectoryChildrenProvider>
  );
};

export const DirectoryGrid: YextComponentConfig<DirectoryGridProps> = {
  label: msg("components.directoryGrid", "Directory Grid"),
  fields: directoryGridFields,
  defaultProps: {
    ...directoryCardsSource.defaultWrapperProps,
    data: getNormalizedDirectoryGridData(directoryCardsSource.defaultValue),
    styles: {
      backgroundColor: backgroundColors.background1.value,
    },
  },
  resolveData: (data, params) => {
    const streamDocument = params.metadata?.streamDocument;
    const normalizedData = getNormalizedDirectoryGridData(data.props.data);
    data = { ...data, props: { ...data.props, data: normalizedData } };

    if (
      Array.isArray(streamDocument?.dm_directoryChildren) &&
      streamDocument.dm_directoryChildren.length === 0
    ) {
      return {
        ...data,
        props: { ...data.props, slots: { ...data.props.slots, CardSlot: [] } },
      };
    }

    if (
      !streamDocument?.dm_directoryChildren ||
      !isDirectoryGrid(streamDocument.dm_directoryChildren)
    ) {
      return data;
    }

    const sortedDirectoryChildren = getSortedDirectoryChildren(
      streamDocument.dm_directoryChildren
    );
    const titleField = normalizedData.mappings?.cardTitle.constantValueEnabled
      ? ""
      : normalizedData.mappings?.cardTitle.field || "name";
    const titleItems = directoryCardsSource.resolveItems(normalizedData, {
      ...streamDocument,
      dm_directoryChildren: sortedDirectoryChildren,
    });
    const currentCards = data.props.slots?.CardSlot ?? [];
    const firstCardProps = currentCards[0]?.props;
    const usedCards = new Set<number>();
    const updatedCards = sortedDirectoryChildren.map((child, index) => {
      // Stable child ids keep customization attached to the same entity. Legacy
      // cards without references retain their positional/template behavior.
      const existingIndex = currentCards.findIndex((card, cardIndex) => {
        if (usedCards.has(cardIndex)) return false;
        const reference = card.props.parentData?.childRef;
        return reference?.childId
          ? reference.childId === child.id
          : (reference?.childIndex ?? cardIndex) === index;
      });
      if (existingIndex >= 0) usedCards.add(existingIndex);
      const card =
        existingIndex >= 0
          ? currentCards[existingIndex]
          : defaultDirectoryCardSlotData(
              `DirectoryCard-${crypto.randomUUID()}`,
              index,
              undefined,
              firstCardProps?.styles,
              firstCardProps?.slots
            );
      const cardTitle =
        titleItems[index]?.cardTitle !== undefined
          ? resolveComponentData(
              titleItems[index].cardTitle,
              streamDocument.locale || "en",
              streamDocument,
              { output: "plainText" }
            )
          : "[[name]]";
      const cardSlots = (card.props.slots ?? {}) as Partial<
        DirectoryCardProps["slots"]
      >;

      return {
        ...card,
        props: {
          ...card.props,
          index,
          parentData: { childRef: createDirectoryChildReference(child, index) },
          field: titleField,
          data: {
            ...card.props.data,
            cardTitle,
            linkOverride: normalizedData.mappings?.linkOverride,
            showAddress: normalizedData.mappings?.showAddress,
            showHoursStatus: normalizedData.mappings?.showHoursStatus,
            showPhoneNumber: normalizedData.mappings?.showPhoneNumber,
          },
          slots: {
            ...cardSlots,
            HeadingSlot: (cardSlots.HeadingSlot ?? []).map(
              (headingSlot, headingIndex) =>
                headingIndex === 0
                  ? {
                      ...headingSlot,
                      props: {
                        ...headingSlot.props,
                        parentData: {
                          field: titleField,
                          text: cardTitle,
                        },
                      },
                    }
                  : headingSlot
            ),
          },
        },
      };
    });

    return {
      ...data,
      props: {
        ...data.props,
        data: normalizedData,
        slots: {
          ...data.props.slots,
          CardSlot: updatedCards,
        },
      },
    };
  },
  render: (props) => <DirectoryGridWrapper {...props} />,
};
