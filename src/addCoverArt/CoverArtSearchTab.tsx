/* eslint-disable @next/next/no-img-element */
import type { CoverPickerProps } from "./AddCoverArt";

import IconButton from "../components/IconButton";
import CloseIcon from "../icons/CloseIcon";
import MusicIcon from "../icons/MusicIcon";
import SearchIcon from "../icons/SearchIcon";
import { useEffect, useRef, useState } from "react";
import { Image, storeImageToDB } from "../stores/imageDB";
import ErrorIcon from "../icons/ErrorIcon";
import Spinner from "../components/Spinner";
import { useQuery } from "@tanstack/react-query";
import { blobToDataURL } from "./blobToDataURL";
import { z } from "zod";
import Input from "../components/Input";
import classNames from "../utils/classNames";
import { useResultDrag } from "./useResultDrag";
import { recentsStore } from "../stores/recents";

const LastFmImage = z.object({
  "#text": z.string(),
  size: z.string(),
});

const LastFmAlbum = z.object({
  name: z.string(),
  artist: z.string(),
  url: z.string(),
  image: z.array(LastFmImage).length(4),
  streamable: z.string(),
  mbid: z.string(),
});

const LastFmSearchResponse = z.object({
  results: z.object({
    albummatches: z.object({
      album: z.array(LastFmAlbum),
    }),
  }),
});

const SearchResult = ({
  alt,
  link,
  onPick,
}: {
  alt: string;
  link: string;
} & CoverPickerProps) => {
  const {
    isFetching,
    data: image,
    error,
  } = useQuery({
    queryKey: [link],
    queryFn: async () => {
      const response = await fetch(link);
      const imageBlob = await response.blob();
      const content = await blobToDataURL(imageBlob);

      const imageToStore: Image = {
        id: link,
        content,
      };

      return imageToStore;
    },
    retry: 1,
    refetchOnWindowFocus: false,
  });

  useEffect(() => {
    if (error) {
      console.error(error);
    }
  }, [error]);

  const dragAttributes = useResultDrag({
    isDraggable: !!image && !onPick,
    title: alt,
    image: {
      id: image?.id,
      content: image?.content,
    },
  });

  if (error) return null;

  const Result = onPick ? "button" : "div";
  return (
    <Result
      className={classNames(
        "flex items-center justify-center square-aspect-ratio rounded select-none bg-slate-100 dark:bg-slate-600",
        onPick && "cursor-pointer",
      )}
      onClick={async () => {
        if (!onPick || !image) return;

        await storeImageToDB(image);

        onPick({
          title: alt,
          image: image.id,
        });
      }}
    >
      {isFetching && !image && <Spinner className="w-7 h-7" />}
      {image && (
        <img
          draggable={false}
          {...dragAttributes}
          alt={alt}
          src={image.content}
          className="rounded h-full w-full"
        />
      )}
    </Result>
  );
};

export const CoverArtSearchTab = ({ onPick }: CoverPickerProps) => {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [searchQuery, setSearchQuery] = useState(() =>
    onPick && recentsStore.getState().lastSearchQuery
      ? recentsStore.getState().lastSearchQuery
      : "",
  );

  const {
    isFetching,
    data: results,
    error,
    refetch,
  } = useQuery({
    queryKey: [searchQuery],
    queryFn: async () => {
      try {
        const response = await fetch("/api/search-lastfm", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            query: searchQuery,
          }),
        });
        const responseJSON = await response.json();

        const parsedResponse = LastFmSearchResponse.parse(responseJSON);
        const results = parsedResponse.results.albummatches.album
          .filter((album) => !!album.image[3]?.["#text"])
          .map((album) => ({
            ...album,
            image: album.image[3]?.["#text"],
          }));

        if (onPick) {
          recentsStore.setState({
            lastSearchQuery: searchQuery,
          });
        }

        return results;
      } catch (error) {
        if (error instanceof Error) {
          console.error(error);
          throw error;
        } else {
          throw new Error("Could not search", {
            cause: error,
          });
        }
      }
    },
    enabled: false,
    retry: 0,
  });

  return (
    <div className="flex min-h-0 flex-grow flex-col">
      <form
        className="flex gap-2.5 px-2.5 py-3.5"
        onSubmit={async (event) => {
          event.preventDefault();

          if (searchQuery.length > 0) {
            refetch();
          }
        }}
      >
        <Input
          className="py-1.5 text-xs"
          placeholder="Search for music..."
          value={searchQuery}
          onInput={(event) => {
            setSearchQuery(event.currentTarget.value);
          }}
          ref={searchInputRef}
        />
        <IconButton
          type="submit"
          icon={SearchIcon}
          label="Search"
          disabled={isFetching}
        />
        {!!searchQuery && (
          <IconButton
            icon={CloseIcon}
            label="Clear search"
            onClick={() => {
              setSearchQuery("");
              searchInputRef.current?.focus();
            }}
            disabled={isFetching}
          />
        )}
      </form>
      <div className="flex flex-col items-center gap-2.5 overflow-y-auto px-2.5 pb-5">
        {error instanceof Error && (
          <div className="flex gap-3 bg-red-400 text-black rounded p-2.5 text-sm w-full mb-1">
            <ErrorIcon className="w-5 h-5 flex-shrink-0" />
            {error.message}
          </div>
        )}
        {isFetching && <Spinner className="w-10 h-10" />}
        {!isFetching && !results && (
          <>
            <div className="rounded-full bg-blue-50 p-4 dark:bg-slate-600">
              <MusicIcon className="h-12 w-12 text-blue-600 dark:text-white" />
            </div>
            <div className="max-w-[20ch] text-center font-semibold">
              Search for any album, artist or song to add cover art
            </div>
            <div className="text-xs dark:text-slate-200 text-slate-700">
              Example: &quot;
              <span
                className="cursor-pointer border-b border-dotted dark:border-slate-300 border-slate-400 font-semibold"
                onClick={() => {
                  setSearchQuery("Another Green World");
                  searchInputRef.current?.focus();
                }}
              >
                Another Green World
              </span>
              &quot;
            </div>
          </>
        )}
        {results && !results.length && (
          <>
            <div className="rounded-full bg-blue-50 p-4 dark:bg-slate-600">
              <MusicIcon className="h-12 w-12 text-blue-600 dark:text-white" />
            </div>
            <div className="max-w-[20ch] text-center font-semibold">
              Couldn’t find any results
            </div>
            <div className="max-w-[40ch] text-center text-xs dark:text-slate-200 text-slate-700">
              Check your search for typos, or try a different search. For
              example, &quot;
              <span
                className="cursor-pointer border-b border-dotted dark:border-slate-300 border-slate-400 font-semibold"
                onClick={() => {
                  setSearchQuery("Brian Eno");
                  searchInputRef.current?.focus();
                }}
              >
                Brian Eno
              </span>
              &quot;
            </div>
          </>
        )}
        {results && (
          <div className="grid w-full grid-cols-3 gap-2.5">
            {results.map((result) => {
              const image = result.image;

              if (!image) {
                return null;
              }

              return (
                <SearchResult
                  alt={`${result.artist} - ${result.name}`}
                  link={image}
                  key={image}
                  onPick={onPick}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
