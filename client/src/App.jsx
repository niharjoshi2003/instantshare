import React from 'react';
import useSocket from './hooks/useSocket.js';
import RoomJoin from './components/RoomJoin.jsx';
import Room from './components/Room.jsx';

export default function App() {
  const s = useSocket();

  if (!s.roomCode) {
    return (
      <RoomJoin
        connected={s.connected}
        onCreate={s.createRoom}
        onJoin={s.joinRoom}
        error={s.error}
        clearError={s.clearError}
      />
    );
  }

  return (
    <Room
      socket={s.socket}
      roomCode={s.roomCode}
      label={s.label}
      peerConnected={s.peerConnected}
      peerEverConnected={s.peerEverConnected}
      peerLeft={s.peerLeft}
      history={s.history}
      incomingRequest={s.incomingRequest}
      sendShareRequest={s.sendShareRequest}
      acceptTransfer={s.acceptTransfer}
      declineTransfer={s.declineTransfer}
      leaveRoom={s.leaveRoom}
      latency={s.latency}
      sessionStart={s.sessionStart}
      logs={s.logs}
      connected={s.connected}
    />
  );
}
