/*
 * Copyright 2022-2024 BG Information Systems Ltd
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License. 
 */

import React, { useCallback, useEffect, useState, useRef } from 'react';
import LapView from './LapView';
import ContextMenu from './ContextMenu';
import ScoringAbbreviation from './ScoringAbbreviation';
import RaceType from '../model/race-type';

/**
 * Display the details of a race entry
 * @param {Object} props
 * @param {SynchronousEntry} entry
 * @param {Function} props.addLap
 * @param {function} props.removeLap
 * @param {updateLap} props.updateLap
 * @param {function} props.setScoringAbbreviation
 * @param {function} props.onRaceEntryDrop
 * @param {function} [props.onFastGroup]
 * @param {boolean} [props.inFastGroup = false]
 * @param {function} props.showUserMessage
 * @returns {HTMLTableRowElement}
 */
function RaceEntryView({entry, addLap, removeLap, updateLap, setScoringAbbreviation, onRaceEntryDrop, onFastGroup, inFastGroup = false, onFinishEntry, onUnfinishEntry, showUserMessage}) {
    const [editMode, setEditMode] = useState(false);
    const [disabled, setDisabled] = useState(false);
    const [showContextMenu, setShowContextMenu] = useState(false);
    const [contextMenuCoords, setContextMenuCoords] = useState({x: 0, y: 0});
    const prevVersion = useRef(entry.entry.metadata.version);
    const prevSignedUpVersion = useRef(entry.signedUp.metadata.version);
    const lapsView = [];
    let classes = 'race-entry-view w3-row w3-border bgis-light-blue bgis-hover-dark-blue';

    // gesture tracking variables
    let start = {};
	let end = {};
	let tracking = false;
    let touchTimeoutId = null;
	const thresholdTime = 500;
	const thresholdDistance = 10;
    const longTouchTimeout = 500;
    const handleLastLapCellKeyUp = useCallback(async (event) => {
        if (event.key === 'Enter') {
            let timeInMilliseconds = 0;
            if (updateLap) {
                // validate entry
                if (/^(\d+:(?=[0-5]?\d:[0-5]?\d))?([0-5]?\d:(?=[0-5]?\d))?([0-5]?\d)$/.test(event.target.value)) {
                    setEditMode(false);
                    const timeComponents = /^((?<=^)\d*(?=:[0-5]?\d:))*:?((?<=^|:)[0-5]?\d(?=:))?:?((?<=^|:)[0-5]?\d(?=$))$/.exec(event.target.value);
                    // get hours
                    timeInMilliseconds += isNaN(timeComponents[1]) ? 0 : 3600000 * timeComponents[1];
                    // get minutes
                    timeInMilliseconds += isNaN(timeComponents[2]) ? 0 : 60000 * timeComponents[2];
                    // get seconds
                    timeInMilliseconds += isNaN(timeComponents[3]) ? 0 : 1000 * timeComponents[3];
                }
                else {
                    // advise user input is in wrong format
                    if (showUserMessage) {
                        showUserMessage('Time must be in the format [hh:][mm:]ss.');
                    }
                    return;
                }
                // only update lap time if value has changed. Otherwise entry will remain disabled and not reenabled as response will not have changed value.
                const oldTime = entry.laps.entities.reduce((a, b) => {return {time: a.time + b.time}}).time;
                if (oldTime !== timeInMilliseconds) {
                    setDisabled(true);
                    setEditMode(false);
                    const result = await updateLap(entry, timeInMilliseconds);
                    if (!result) {
                        setDisabled(false);
                    }
                }
                else {
                    setEditMode(false);
                }
            }
        }
        if (event.key === 'Escape') {
            setEditMode(false);
        }
    }, [entry, updateLap, showUserMessage]);

    const handleLastLapCellFocusOut = useCallback(() => {
        setEditMode(false);
    }, []);

    useEffect(() => {
        if (prevVersion.current !== entry.entry.metadata.version || prevSignedUpVersion.current !== entry.signedUp.metadata.version) {
            setDisabled(false);
            prevVersion.current = entry.entry.metadata.version;
            prevSignedUpVersion.current = entry.signedUp.metadata.version;
        }
    }, [entry]);

    async function handleClick(event) {
        if (!editMode && !disabled) {
            let result;
            if (event.button === 0 && event.ctrlKey) {
                if (removeLap) {
                    setDisabled(true);
                    result = await removeLap(entry);
                }    
            }
            else if (event.button === 0) {
                if (!entry.finishedRace && !entry.scoringAbbreviation && entry.race.currentStartTime < new Date()  && addLap) {
                    setDisabled(true);
                    result = await addLap(entry);
                }
            }
            if (!result) {
                setDisabled(false);
            }
        }
    }

    function handleCloseContextMenu() {
        setShowContextMenu(false);
    }

    function handleContextMenu(event) {
        event.preventDefault();
        setShowContextMenu(true);
        setContextMenuCoords({x: event.clientX, y: event.clientY});
    }

    function handleEditLapClick() {
        if (!editMode && !disabled) {
            // do not enter edit mode if there is no lap time to edit
            if (entry.laps.entities.length > 0) {
                setEditMode(true);
            }
        }
    }

    async function handleFinishEntryClick() {
        if(!disabled && onFinishEntry) {
            try {
                setDisabled(true);
                await onFinishEntry(entry.entry);
            }
            catch (error) {
                // advise user input is in wrong format
                if (showUserMessage) {
                    showUserMessage(error.message);
                    setDisabled(false);
                }
            }
        }
    }

    async function handleUnfinishEntryClick() {
        if(!disabled && onUnfinishEntry) {
            try {
                setDisabled(true);
                await onUnfinishEntry(entry.entry);
            }
            catch (error) {
                // advise user input is in wrong format
                if (showUserMessage) {
                    showUserMessage(error.message);
                    setDisabled(false);
                }
            }
        }
    }

    function gestureStart(event) {
        tracking = true;
        /* could use e.timeStamp but apparently it's 'whack' in Fx/Android */
        start.t = Date.now();
        start.x = event.clientX;
        start.y = event.clientY;
        touchTimeoutId = setTimeout(() => {
            if (!editMode && !disabled) {
                // do not enter edit mode if there is no lap time to edit
                // if (entry.laps.entities.length > 0) {
                //     setEditMode(true);
                // }
                handleContextMenu(event);
                tracking = false;
            }
        }, longTouchTimeout);
	};

	function gestureMove(event) {
		if (tracking) {
			event.preventDefault();
            if (touchTimeoutId) {
                clearTimeout(touchTimeoutId);
                touchTimeoutId = null;
            }
            end.x = event.clientX;
			end.y = event.clientY;
		}
	}

	function gestureEnd() {
        if (tracking) {
            if (touchTimeoutId) {
                clearTimeout(touchTimeoutId);
                touchTimeoutId = null;
            }
            tracking = false;
            var now = Date.now();
            var deltaTime = now - start.t;
            var deltaX = end.x - start.x;
            var deltaY = end.y - start.y;
            /* work out what the movement was */
            if (deltaTime > thresholdTime) {
                /* gesture too slow */
                return;
            } else {
                if ((deltaX > thresholdDistance)&&(Math.abs(deltaY) < thresholdDistance)) {
                    // o.innerHTML = 'swipe right';
                } else if ((-deltaX > thresholdDistance)&&(Math.abs(deltaY) < thresholdDistance)) {
                    removeLap(entry);
                } else if ((deltaY > thresholdDistance)&&(Math.abs(deltaX) < thresholdDistance)) {
                    // o.innerHTML = 'swipe down';
                } else if ((-deltaY > thresholdDistance)&&(Math.abs(deltaX) < thresholdDistance)) {
                    // o.innerHTML = 'swipe up';
                }
            }
        }
	}

    function gestureCancel() {
        if (touchTimeoutId) {
            clearTimeout(touchTimeoutId);
            touchTimeoutId = null;
        }
        tracking = false;
    }

    async function handleScoringAbbreviationSelection(event) {
        if (setScoringAbbreviation) {
            setDisabled(true);
            const result = await setScoringAbbreviation(entry, event.target.value);
            if (!result) {
                setDisabled(false);
            }
        }
    }

    function handleFastGroupClick(event) {
        event.stopPropagation(); // do not want to call add lap
    }

    function handleFastGroupChange() {
        if (onFastGroup) {
            onFastGroup(entry.dinghy.dinghyClass.name + entry.dinghy.sailNumber + entry.helm.name);
        }
    }

    function dragStartHandler(event) {
        event.dataTransfer.setData('text/html', entry.dinghy.dinghyClass.name + entry.dinghy.sailNumber + entry.helm.name);
        event.dataTransfer.dropEffect = 'move';
    }

    function dragOverHandler(event) {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'move';
    }

    async function dropHandler(event) {
        event.preventDefault();
        const subjectKey = event.dataTransfer.getData('text/html');
        const targetKey = entry.dinghy.dinghyClass.name + entry.dinghy.sailNumber + entry.helm.name;
        if (onRaceEntryDrop && subjectKey !== targetKey) {
            if (entry.race.type === RaceType.PURSUIT) {
                setDisabled(true);
            }
            const result = await onRaceEntryDrop(event.dataTransfer.getData('text/html'), entry.dinghy.dinghyClass.name + entry.dinghy.sailNumber + entry.helm.name);
            if (!result) {
                setDisabled(false);
            }
        }
    }

    let cumulativeLapTimes = 0;
    if (entry.laps.entities.length === 0) {
        // insert an 'empty' element to expand containing div and align scoring abbreviation to right
        lapsView.push(<div key=' ' className='w3-cell w3-left w3-padding-small'><output> </output></div>);
    }
    else {
        for (let i = 0; i < entry.laps.entities.length; i++) {
            const lap = entry.laps.entities[i];
            cumulativeLapTimes += lap.time;
            let lapView;
            if (i === (entry.laps.entities.length - 1)) {
                if (editMode) {
                    lapView = <LapView key={lap.number} value={cumulativeLapTimes} editable={true} keyup={handleLastLapCellKeyUp} focusout={handleLastLapCellFocusOut} />
                }
                else {
                    lapView = <LapView key={lap.number} value={cumulativeLapTimes} editable={false} />
                }
            }
            else {
                lapView = <LapView key={lap.number} value={cumulativeLapTimes} editable={false} />
            }
            lapsView.push(lapView);
        }
    }    

    if (entry.scoringAbbreviation === 'DNS') {
        classes += ' did-not-start';
    }
    else if (entry.scoringAbbreviation === 'DSQ') {
        classes += ' disqualified';
    }
    else if (entry.scoringAbbreviation === 'OCS') {
        classes += ' on-course-side';
    }
    else if (entry.scoringAbbreviation === 'RET') {
        classes += ' retired';
    }
    else if (entry.scoringAbbreviation === 'DNC') {
        classes += ' did-not-compete';
    }
    else if (entry.scoringAbbreviation === 'DNF') {
        classes += ' did-not-finish';
    }
    else if (entry.onLastLap) {
        classes += ' on-last-lap';
    }
    else if (entry.finishedRace) {
        classes += ' finished-race';
    }
    if (disabled) {
        if (classes === '') {
            classes = 'race-entry-view w3-row disabled';
        }
        else {
            classes += ' disabled';
        }
    }

    return (
        <div className={classes} onContextMenu={handleContextMenu} onDragStart={dragStartHandler} onDragOver={dragOverHandler} onDrop={dropHandler} draggable >
            <div>
                <div className='cursor-pointer preserve-whitespace' onClick={handleClick}
                    onPointerDown={gestureStart} onPointerMove={gestureMove} onPointerUp={gestureEnd} onPointerOut={gestureEnd}
                    onPointerLeave={gestureEnd} onPointerCancel={gestureCancel} >
                    <div className='w3-col m2 w3-padding-small bgis-cell' >
                        <output>{entry.dinghy.dinghyClass.name}</output>
                    </div>
                    <div className='w3-col m1 w3-padding-small bgis-cell w3-right-align' >
                        <output className='sail-number'>{entry.dinghy.sailNumber.slice(0, Math.max(0, entry.dinghy.sailNumber.length - 3))}<b>{entry.dinghy.sailNumber.slice(-3)}</b></output>
                    </div>
                    <div className='w3-col m2 w3-padding-small bgis-cell' >
                        <output>{entry.helm.name}</output>
                    </div>
                    <div className='w3-col m1-half w3-padding-small' >
                        <output id={entry.dinghy.dinghyClass.name + '-' + entry.dinghy.sailNumber + '-' + entry.helm.name + '-position'}>{entry.position != null ? entry.position : ' '}</output>
                    </div>
                    <div className='w3-col m5 w3-hide-small'>
                        <div className='w3-cell-row bgis-cell' >
                            {lapsView}
                        </div>
                    </div>
                    <div className='w3-col m1 w3-padding-small'>
                        <ScoringAbbreviation key={entry.scoringAbbreviation} value={entry.scoringAbbreviation} onChange={handleScoringAbbreviationSelection} />
                    </div>
                </div>
                {onFastGroup ? <div className='w3-col m1-half w3-padding-small'><input className={'bgis-check'} type='checkbox' onClick={handleFastGroupClick} onChange={handleFastGroupChange} checked={inFastGroup} /></div> : null}
            </div>
            {showContextMenu && (entry.scoringAbbreviation == '') && <ContextMenu className='context-menu' x={contextMenuCoords.x} y={contextMenuCoords.y} onClose={handleCloseContextMenu} >
                        {!(entry.laps.totalElements < 1) && <li className='context-menu-item' onClick={handleEditLapClick} >Edit Lap</li>}
                        {onFinishEntry && (!(entry.earlyFinish || entry.finishedRace || entry.laps.totalElements < 1)) && <li className='context-menu-item' onClick={handleFinishEntryClick} >Set as Finished</li>}
                        {onUnfinishEntry && (entry.earlyFinish) && <li className='context-menu-item' onClick={handleUnfinishEntryClick} >Unfinish Entry</li>}
                    </ContextMenu>}
        </div>
    )
}

/**
 * Action to take when PostponeRaceDialog postpone button clicked
 * @callback RaceEntryView~updateLap
 * @param {SynchronousEntry} entry 
 * @param {Number | String} value 
 * @returns {Boolean}
 */

export default RaceEntryView;